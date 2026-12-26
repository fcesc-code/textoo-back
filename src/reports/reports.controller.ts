import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { ClassesService, settingsOf } from '../classes/classes.service';
import { ClassDocument } from '../classes/classes.schema';
import { isOver } from '../games/game-state';
import { GameStore } from '../games/game-store';
import { ResultsRepository } from '../results/results.repository';
import { UsersRepository } from '../users/repositories/users.repository';
import { classReport, Task } from './class-report';
import type { SessionRequest } from '../auth/interfaces/session.interface';

@Controller('classes')
@ApiBearerAuth('access_token')
@UseGuards(AuthGuard('jwt'))
export class ReportsController {
  constructor(
    private classes: ClassesService,
    private games: GameStore,
    private resultsDB: ResultsRepository,
    private activitiesDB: SharedActivitiesRepository,
    private usersDB: UsersRepository,
  ) {}

  /** What the teacher keeps of a class, to give the marks. */
  @Get('/:id/report')
  async getReport(@Req() { user }: SessionRequest, @Param('id') id: string) {
    const teacher = String(user._id);
    const found = await this.classes.findOwn(id, teacher);
    const members = found.members.map((member) => member.user);
    const [activities, games, people] = await Promise.all([
      this.findActivities(found),
      this.findGames(id, teacher),
      this.usersDB.findAliases([...members, teacher]),
    ]);
    const marks = await this.resultsDB.findMarks(
      members,
      activities.map((task) => task.id),
      games.map((task) => task.id),
    );
    const names = new Map(people.map((p) => [String(p._id), p.alias]));
    const students = found.members
      .map((member) => ({ ...member, alias: names.get(member.user) ?? '' }))
      // Those who deleted their account have no results either.
      .filter(({ alias }) => alias)
      .sort((a, b) => a.alias.localeCompare(b.alias, 'ca'));
    return {
      _id: found._id,
      name: found.name,
      ...settingsOf(found),
      teacher: names.get(teacher) ?? '',
      generated: new Date(),
      ...classReport(students, [...activities, ...games], marks),
    };
  }

  /** Also those that were deleted or archived later. */
  private async findActivities(found: ClassDocument): Promise<Task[]> {
    const titles = await this.activitiesDB.findTitles(found.activities);
    const known = new Map(titles.map((a) => [String(a._id), a]));
    const given = new Map(
      (found.assignments ?? []).map((a) => [a.activity, a]),
    );
    return found.activities.flatMap((id) => {
      const { title, type } = known.get(id) ?? given.get(id) ?? {};
      if (!title || !type) return [];
      const { gradable = false, assigned = null } = given.get(id) ?? {};
      const kind = 'activity' as const;
      return [{ kind, id, title, type, gradable, assigned, pending: false }];
    });
  }

  private async findGames(id: string, teacher: string): Promise<Task[]> {
    const games = await this.games.findByClass(id);
    return games
      .filter(({ status }) => status.organizer === teacher)
      .sort((a, b) => a.status.start.localeCompare(b.status.start))
      .map((game) => ({
        kind: 'game' as const,
        id: game.id,
        title: game.title,
        type: game.info.type,
        gradable: !!game.gradable,
        assigned: game.assigned ?? null,
        pending: !isOver(game),
      }));
  }
}
