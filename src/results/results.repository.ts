import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DB_RECORDS_COLLECTION } from '../shared/constants/collections';
import { Result } from './results.interfaces';
import { RESULTS } from './results.schema';

/** The statistics are made with the last ones. */
const MAX_RESULTS = 5000;

@Injectable()
export class ResultsRepository {
  constructor(
    @InjectModel(RESULTS, DB_RECORDS_COLLECTION)
    private ResultModel: Model<Result>,
  ) {}

  async create(result: Omit<Result, '_id'>): Promise<Result> {
    return this.ResultModel.create(result) as unknown as Promise<Result>;
  }

  /** From the oldest. */
  async findByUser(user: string): Promise<Result[]> {
    return this.findLast({ user });
  }

  /** From the oldest, and without those of the person who wrote them. */
  async findByActivities(
    activities: string[],
    author: string,
    since = new Date(0),
  ): Promise<Result[]> {
    return this.findLast({
      activity: { $in: activities },
      user: { $ne: author },
      played: { $gte: since },
    });
  }

  /** From the oldest. */
  async findByMembers(
    activities: string[],
    users: string[],
  ): Promise<Result[]> {
    return this.findLast({
      activity: { $in: activities },
      user: { $in: users },
    });
  }

  async findByGame(gameCode: string): Promise<Result[]> {
    return this.ResultModel.find({ gameCode: { $eq: gameCode } })
      .select('-details')
      .lean<Result[]>()
      .exec();
  }

  /** They stay in the progress of each player, but not in the game. */
  async removeFromGame(gameCode: string): Promise<void> {
    await this.ResultModel.updateMany(
      { gameCode: { $eq: gameCode } },
      { $unset: { gameCode: 1 } },
    ).exec();
  }

  async deleteByUser(user: string): Promise<void> {
    await this.ResultModel.deleteMany({ user }).exec();
  }

  private async findLast(filter: object): Promise<Result[]> {
    const results = await this.ResultModel.find(filter)
      .sort({ played: -1 })
      .limit(MAX_RESULTS)
      .lean<Result[]>()
      .exec();
    return results.reverse();
  }
}
