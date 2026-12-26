import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DB_GROUPS_COLLECTION } from '../shared/constants/collections';
import { PublicUser } from '../users/repositories/users.repository';
import { PLAYERS } from './players.schema';

/** Browsers run the timers of hidden tabs only once a minute. */
export const SILENT_AFTER = 90_000;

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
    @InjectModel(PLAYERS, DB_GROUPS_COLLECTION)
    private PlayerModel: Model<
      GamePlayer & { game: string; seen?: Date; expires: Date }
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

  async has(game: string, user: string): Promise<boolean> {
    return !!(await this.PlayerModel.exists({ game, user }).exec());
  }

  async invite(game: string, users: PublicUser[], expires: Date) {
    await this.PlayerModel.insertMany(
      users.map((user) => ({
        game,
        user: String(user._id),
        alias: user.alias,
        avatar: user.avatar ?? '',
        online: false,
        expires,
      })),
    );
  }

  async add(game: string, user: PublicUser, expires: Date): Promise<void> {
    await this.PlayerModel.updateOne(
      { game, user: String(user._id) },
      {
        $set: {
          alias: user.alias,
          avatar: user.avatar ?? '',
          online: true,
          seen: new Date(),
        },
        $setOnInsert: { expires },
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
