import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PublicUser } from '../users/repositories/users.repository';
import { PLAYERS } from './players.schema';

/** Browsers run the timers of hidden tabs only once a minute. */
export const SILENT_AFTER = 90_000;
const EARLY = 10_000;

/** What the players of a game have in common. */
export interface GameTerm {
  activity: string;
  from: Date;
  until: Date;
  expires: Date;
}

export interface GamePlayer {
  user: string;
  alias: string;
  avatar: string;
  online: boolean;
}

/**
 * Many players come in at once, and each one gives signs of life. Here each one
 * has its own document, and the game is only told about what changes.
 */
@Injectable()
export class PlayersRepository {
  constructor(
    @InjectModel(PLAYERS)
    private PlayerModel: Model<
      GamePlayer & GameTerm & { game: string; seen?: Date }
    >,
  ) {}

  /** In the order in which they were invited or came in. */
  async findByGame(game: string): Promise<GamePlayer[]> {
    return this.PlayerModel.find({ game })
      .sort({ _id: 1 })
      .select('user alias avatar online')
      .lean<GamePlayer[]>()
      .exec();
  }

  /** The codes of the games of this user that are not over, the next first. */
  async findPending(user: string, max: number): Promise<string[]> {
    const found = await this.PlayerModel.find({
      user,
      until: { $gt: new Date() },
    })
      .sort({ from: 1 })
      .limit(max)
      .select('game')
      .lean<{ game: string }[]>()
      .exec();
    return found.map(({ game }) => game);
  }

  async has(game: string, user: string): Promise<boolean> {
    return !!(await this.PlayerModel.exists({ game, user }).exec());
  }

  /** Also when it is over. The clock of the page can be some seconds early. */
  async hasStarted(activity: string, user: string): Promise<boolean> {
    const now = new Date(Date.now() + EARLY);
    return !!(await this.PlayerModel.exists({
      activity,
      user,
      from: { $lte: now },
    }).exec());
  }

  /** If somebody is in a game with this activity now, or if this user is. */
  async isPlaying(activity: string, user?: string): Promise<boolean> {
    const now = new Date();
    return !!(await this.PlayerModel.exists({
      activity: { $eq: activity },
      from: { $lte: now },
      until: { $gt: now },
      ...(user ? { user } : {}),
    }).exec());
  }

  /** The game is over for all of them. */
  async release(game: string): Promise<void> {
    await this.PlayerModel.updateMany(
      { game },
      { $set: { until: new Date() } },
    ).exec();
  }

  async invite(game: string, users: PublicUser[], term: GameTerm) {
    await this.PlayerModel.insertMany(
      users.map((user) => ({
        game,
        user: String(user._id),
        alias: user.alias,
        avatar: user.avatar ?? '',
        online: false,
        ...term,
      })),
    );
  }

  async add(game: string, user: PublicUser, term: GameTerm): Promise<void> {
    await this.PlayerModel.updateOne(
      { game, user: String(user._id) },
      {
        $set: {
          alias: user.alias,
          avatar: user.avatar ?? '',
          online: true,
          seen: new Date(),
        },
        $setOnInsert: term,
      },
      { upsert: true },
    ).exec();
  }

  /** Returns if the player was already online. */
  async giveSignOfLife(game: string, user: string): Promise<boolean> {
    const player = await this.PlayerModel.findOneAndUpdate(
      { game, user, online: true },
      { $set: { seen: new Date() } },
    ).exec();
    return !!player;
  }

  /** Returns if there was something to change. */
  async leave(game: string, user: string): Promise<boolean> {
    const { modifiedCount } = await this.PlayerModel.updateOne(
      { game, user, online: true },
      { $set: { online: false } },
    ).exec();
    return modifiedCount > 0;
  }

  /**
   * Those who have closed the page or lost the connection without saying it.
   * Returns if there was somebody.
   */
  async disconnectSilent(game: string, now = Date.now()): Promise<boolean> {
    const { modifiedCount } = await this.PlayerModel.updateMany(
      { game, online: true, seen: { $lt: new Date(now - SILENT_AFTER) } },
      { $set: { online: false } },
    ).exec();
    return modifiedCount > 0;
  }

  async deleteByGame(game: string): Promise<void> {
    await this.PlayerModel.deleteMany({ game }).exec();
  }
}
