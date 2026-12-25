import { createHmac } from 'crypto';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { setting } from '../settings';
import { DB_USERS_COLLECTION } from '../../shared/constants/collections';

export const ATTEMPTS = 'attempts';

export interface Limit {
  /** What is counted, such as an address. It is never stored as it is. */
  of: string[];
  max: number;
  minutes: number;
}

/**
 * Limits how many times something can be tried. The counters are in the
 * database because every instance of the API has its own memory.
 */
@Injectable()
export class AttemptsService {
  constructor(
    @InjectModel(ATTEMPTS, DB_USERS_COLLECTION)
    private AttemptsModel: Model<{
      _id: string;
      count: number;
      expires: Date;
    }>,
  ) {}

  /** Counts one more attempt, or fails when there have been too many. */
  async add(limits: Limit[]): Promise<void> {
    const counts = await Promise.all(limits.map((l) => this.change(l, 1)));
    if (counts.some((count, i) => count > limits[i].max)) {
      throw new HttpException(
        'Too many attempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** What went well does not count. */
  async forgive(limits: Limit[]): Promise<void> {
    await Promise.all(limits.map((l) => this.change(l, -1)));
  }

  private async change({ of, minutes }: Limit, by: number): Promise<number> {
    const length = minutes * 60_000;
    const period = Math.floor(Date.now() / length);
    const _id = createHmac('sha256', setting('SECRET_KEY'))
      .update(JSON.stringify([...of, period]))
      .digest('hex');
    const { count } = await this.AttemptsModel.findOneAndUpdate(
      { _id },
      {
        $inc: { count: by },
        $setOnInsert: { expires: new Date((period + 1) * length) },
      },
      { upsert: true, returnDocument: 'after' },
    ).exec();
    return count;
  }
}
