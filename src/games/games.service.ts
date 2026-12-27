import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isMongoId } from 'class-validator';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { canTeach } from '../activities/services/access.service';
import { ClassesRepository } from '../classes/classes.repository';
import { ClassDocument } from '../classes/classes.schema';
import { newCode } from '../classes/code';
import { ResultsRepository } from '../results/results.repository';
import { ResultsService } from '../results/results.service';
import { CLASS_SIZE } from '../shared/constants/class-size';
import { UserDto } from '../users/dtos/users.dtos';
import {
  PublicUser,
  UsersRepository,
} from '../users/repositories/users.repository';
import { GameAnswerInput, GameInput } from './dtos/game.dto';
import {
  acceptsAnswers,
  canClose,
  hasStarted,
  isOver,
  scoresOf,
  termOf,
  toPlayer,
} from './game-state';
import { GameStore } from './game-store';
import { Game } from './game.interfaces';
import { PlayersRepository } from './players.repository';
import { TurnsService } from './turns.service';

const ATTEMPTS = 5;
const MAX_PENDING = 10;
/** The clock of who creates the game can be late. */
const LATE = 60_000;
const ONLY_CLASSES = 'Only the games of a class can count';
const DUPLICATE_KEY = 11000;
/** The first games have the long id that Firestore gives. */
const CODE = /^([A-HJKMNP-Z2-9]{6}|[A-Za-z0-9]{20})$/;

@Injectable()
export class GamesService {
  constructor(
    private store: GameStore,
    private players: PlayersRepository,
    private turns: TurnsService,
    private results: ResultsService,
    private resultsDB: ResultsRepository,
    private activitiesDB: SharedActivitiesRepository,
    private usersDB: UsersRepository,
    private classesDB: ClassesRepository,
  ) {}

  async list(user: string) {
    return this.store.findByOrganizer(user);
  }

  /** Those where I am invited, or where I came in, and that are not over. */
  async listPending(user: string) {
    const codes = await this.players.findPending(user, MAX_PENDING);
    const games = await Promise.all(codes.map((code) => this.store.get(code)));
    return games.flatMap((game, index) =>
      game && !isOver(game)
        ? [
            {
              code: codes[index],
              title: game.title,
              activityTitle: game.info.activityTitle,
              start: game.status.start,
              maxTime: game.status.maxTime,
            },
          ]
        : [],
    );
  }

  /** The next ones first, and then the last that were played. */
  async listOfClass(id: string, user: string) {
    const found = await this.findClass(id);
    const isMember = found.members.some((member) => member.user === user);
    if (found.owner !== user && !isMember) {
      throw new NotFoundException('Class not found');
    }
    const games = await this.store.findByClass(id);
    return games
      .map(({ id: code, title, info, status, gradable, assigned }) => ({
        code,
        title,
        activityTitle: info.activityTitle,
        start: status.start,
        maxTime: status.maxTime,
        closed: status.closed,
        gradable: !!gradable,
        assigned: assigned ?? null,
      }))
      .sort(
        (a, b) =>
          Number(a.closed) - Number(b.closed) ||
          (a.closed ? -1 : 1) * a.start.localeCompare(b.start),
      )
      .slice(0, 50);
  }

  async create(user: string, input: GameInput): Promise<string> {
    const { game, invited } = await this.build(user, input);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const code = newCode();
      if (!(await this.store.create(code, game))) continue;
      await this.invite(code, game, invited);
      return code;
    }
    throw new Error('There is no free code for the game');
  }

  /** The game starts again, without the answers that it had. */
  async update(code: string, user: string, input: GameInput): Promise<void> {
    const { assigned } = await this.own(code, user);
    const { game, invited } = await this.build(user, input);
    if (assigned && game.classId) game.assigned = assigned;
    await this.forget(code);
    await this.store.replace(code, game);
    await this.invite(code, game, invited);
  }

  /** Without starting it again. */
  async setGradable(code: string, user: string, gradable: boolean) {
    const { classId } = await this.own(code, user);
    if (!classId) throw new BadRequestException(ONLY_CLASSES);
    await this.store.setGradable(code, gradable);
  }

  async delete(code: string, user: string): Promise<void> {
    await this.own(code, user);
    await this.store.delete(code);
    await this.forget(code);
  }

  /** Also those who have the code but were not invited. */
  async join(code: string, user: UserDto): Promise<{ answered: boolean }> {
    const game = await this.find(code);
    const id = String(user._id);
    const marks = await this.resultsDB.findByGame(code);
    const answered = marks.some((mark) => mark.user === id);
    if (isOver(game)) return { answered };
    const players = await this.players.findByGame(code);
    const { organizer } = game.status;
    const known = [organizer, ...players.map(({ user }) => user)].includes(id);
    // A whole class fits, and also its teacher.
    const guests = players.filter((player) => player.user !== organizer);
    if (!known && guests.length >= CLASS_SIZE) {
      throw new ConflictException('This game is full');
    }
    await this.players.add(code, user, termOf(game));
    await this.showPlayers(code);
    return { answered };
  }

  /** Tells that the player goes on there, and finds out who does not. */
  async here(code: string, user: UserDto): Promise<void> {
    this.check(code);
    if (!(await this.players.giveSignOfLife(code, String(user._id)))) {
      await this.join(code, user);
    }
    if (await this.players.disconnectSilent(code)) await this.goOn(code);
  }

  async leave(code: string, user: string): Promise<void> {
    this.check(code);
    if (await this.players.leave(code, user)) await this.goOn(code);
  }

  /** Only the first answer counts. */
  async answer(code: string, user: string, input: GameAnswerInput) {
    const game = await this.find(code);
    if (!(await this.players.has(code, user))) {
      throw new ForbiddenException('Join the game before');
    }
    if (!acceptsAnswers(game)) {
      throw new ConflictException('This game does not accept answers');
    }
    const { activityId } = game.info;
    const played = Date.now() - new Date(game.status.start).getTime();
    const seconds = Math.min(input.seconds, Math.ceil(played / 1000));
    try {
      const { points, maxPoints } = await this.results.save(
        user,
        { ...input, seconds, activityId, game: true },
        code,
      );
      await this.closeIfDone(code);
      return { points, maxPoints, repeated: false };
    } catch (error: any) {
      if (error?.code !== DUPLICATE_KEY) throw error;
      const saved = await this.resultsDB.findByGame(code);
      const before = saved.find((result) => result.user === user);
      if (!before) throw error;
      const { points, maxPoints } = before;
      return { points, maxPoints, repeated: true };
    }
  }

  /** Any player can ask for it, but it only happens when it has to. */
  async closeIfDone(code: string): Promise<{ closed: boolean }> {
    const game = await this.find(code);
    if (game.status.closed) return { closed: true };
    if (!(await this.isDone(code, game))) return { closed: false };
    await this.turns.run(`close ${code}`, async () => {
      const last = await this.store.get(code);
      if (!last || !(await this.isDone(code, last))) return;
      const players = await this.players.findByGame(code);
      const marks = await this.resultsDB.findByGame(code);
      await this.store.close(code, scoresOf(players, marks));
      await this.players.release(code);
    });
    return { closed: true };
  }

  private async isDone(code: string, game: Game): Promise<boolean> {
    if (game.status.closed || !hasStarted(game)) return false;
    const players = await this.players.findByGame(code);
    const marks = await this.resultsDB.findByGame(code);
    return canClose(
      game,
      players,
      marks.map(({ user }) => user),
    );
  }

  /** Without somebody. Maybe the others were waiting for them. */
  private async goOn(code: string): Promise<void> {
    await this.showPlayers(code);
    if (await this.store.get(code)) await this.closeIfDone(code);
  }

  private async showPlayers(code: string): Promise<void> {
    await this.turns.run(`players ${code}`, async () => {
      const players = await this.players.findByGame(code);
      await this.store.setPlayers(code, players.map(toPlayer));
    });
  }

  private async invite(code: string, game: Game, users: PublicUser[]) {
    if (!users.length) return;
    await this.players.invite(code, users, termOf(game));
    await this.showPlayers(code);
  }

  private async forget(code: string): Promise<void> {
    await this.resultsDB.removeFromGame(code);
    await this.players.deleteByGame(code);
  }

  private async build(
    organizer: string,
    input: GameInput,
  ): Promise<{ game: Game; invited: PublicUser[] }> {
    if (input.gradable && !input.classId) {
      throw new BadRequestException(ONLY_CLASSES);
    }
    const start = new Date(input.start);
    if (start.getTime() < Date.now() - LATE) {
      throw new BadRequestException('The game has to start later');
    }
    const ofClass = input.classId ? await this.findClass(input.classId) : null;
    // The same answer for the classes of other people.
    if (ofClass && ofClass.owner !== organizer) {
      throw new NotFoundException('Class not found');
    }
    const activity: any = await this.activitiesDB.findById(input.activityId);
    if (!activity || !canTeach(activity, organizer)) {
      throw new NotFoundException('Activity not found');
    }
    await this.activitiesDB.touch([input.activityId]);
    const game: Game = {
      title: input.title,
      ...(input.classId
        ? { classId: input.classId, gradable: !!input.gradable }
        : {}),
      assigned: new Date().toISOString(),
      info: {
        activityId: input.activityId,
        activityTitle: activity.title,
        language: activity.language,
        keywords: [...(activity.keywords ?? [])],
        type: activity.type,
      },
      status: {
        organizer,
        scheduled: false,
        started: false,
        closed: false,
        maxTime: input.maxTime,
        start: start.toISOString(),
      },
      players: [],
      groupScores: scoresOf([], []),
    };
    const guests = new Set([
      ...(ofClass?.members ?? []).map((member) => member.user),
      ...(input.players ?? []),
    ]);
    return { game, invited: await this.usersDB.findPublic([...guests]) };
  }

  private async findClass(id: string): Promise<ClassDocument> {
    const found = isMongoId(id) ? await this.classesDB.findById(id) : null;
    if (!found) throw new NotFoundException('Class not found');
    return found;
  }

  private check(code: string): void {
    if (!CODE.test(code)) throw new NotFoundException('Game not found');
  }

  private async find(code: string): Promise<Game> {
    this.check(code);
    const game = await this.store.get(code);
    if (!game) throw new NotFoundException('Game not found');
    return game;
  }

  /** The same answer for the games of other people. */
  private async own(code: string, user: string): Promise<Game> {
    const game = await this.find(code);
    if (game.status.organizer !== user) {
      throw new NotFoundException('Game not found');
    }
    return game;
  }
}
