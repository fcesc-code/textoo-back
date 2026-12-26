import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DB_GROUPS_COLLECTION } from '../shared/constants/collections';
import { TURNS } from './turns.schema';

/** If who does it fails without saying it, somebody else can start then. */
const LONGEST = 10_000;
const KEEP = 3_600_000;
/** To gather those who ask for it meanwhile. */
const PAUSE = 250;

/**
 * When many people ask for the same work at once, one does it for all of them.
 * After each request the work starts at least once more, so it sees everything
 * that was written before asking for it.
 */
@Injectable()
export class TurnsService {
  constructor(
    @InjectModel(TURNS, DB_GROUPS_COLLECTION)
    private TurnModel: Model<{
      _id: string;
      asked: number;
      busy: Date;
      expires: Date;
    }>,
  ) {}

  async run(name: string, work: () => Promise<void>): Promise<void> {
    await this.TurnModel.updateOne(
      { _id: name },
      {
        $inc: { asked: 1 },
        $set: { expires: new Date(Date.now() + KEEP) },
        $setOnInsert: { busy: new Date(0) },
      },
      { upsert: true },
    ).exec();
    let turn = await this.TurnModel.findOneAndUpdate(
      { _id: name, busy: { $lt: new Date() } },
      { $set: { busy: this.untilThen() } },
      { returnDocument: 'after' },
    ).exec();
    while (turn) {
      const { asked } = turn;
      try {
        await work();
      } catch (error) {
        await this.TurnModel.updateOne(
          { _id: name },
          { $set: { busy: new Date(0) } },
        ).exec();
        throw error;
      }
      const { modifiedCount } = await this.TurnModel.updateOne(
        { _id: name, asked },
        { $set: { busy: new Date(0) } },
      ).exec();
      if (modifiedCount) return;
      await new Promise((done) => setTimeout(done, PAUSE));
      turn = await this.TurnModel.findOneAndUpdate(
        { _id: name },
        { $set: { busy: this.untilThen() } },
        { returnDocument: 'after' },
      ).exec();
    }
  }

  private untilThen(): Date {
    return new Date(Date.now() + LONGEST);
  }
}
