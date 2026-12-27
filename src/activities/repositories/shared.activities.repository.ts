import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { ActivityDto, CommonActivityDto } from '../dtos/activities.dto';
import { ActivityType, Visibility } from '../dtos/activity.interfaces';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';
import { notArchived } from '../services/archive';
import { MODELS } from '../models/activities.models';

/** What the lists show. The texts are asked for one by one, to play them. */
const LISTED =
  'title task type language keywords font author scores timestamps visibility level variety plays lastUse';

/** What is for everybody, and somebody still uses. */
const listed = () => ({
  visibility: { $ne: Visibility.CLASSES },
  ...notArchived(),
});

export interface ActivityTitle {
  _id: string;
  title: string;
  type: string;
  author?: string;
  visibility?: Visibility;
  lastUse?: Date;
  keywords?: string[];
}

export type ListedActivity = Pick<
  CommonActivityDto,
  | '_id'
  | 'title'
  | 'task'
  | 'type'
  | 'language'
  | 'keywords'
  | 'font'
  | 'author'
  | 'plays'
  | 'lastUse'
>;

@Injectable()
export class SharedActivitiesRepository {
  constructor(
    @InjectModel(MODELS.shared)
    private ActivityModel: Model<CommonActivityDto>,
  ) {}

  /** Some old activities have sentences without a text. */
  findPlayable(): Promise<ListedActivity[]> {
    return this.list({
      ...listed(),
      $or: [
        { type: { $ne: ActivityType.TRANSFORM_ASPECT } },
        {
          'questions.0': { $exists: true },
          questions: { $not: { $elemMatch: { providedText: null } } },
        },
      ],
    });
  }

  private list(filter: object): Promise<ListedActivity[]> {
    return this.ActivityModel.find(filter)
      .select(LISTED)
      .lean<ListedActivity[]>()
      .exec();
  }

  /** Only what is needed to list them. */
  async findTitles(ids: string[]): Promise<ActivityTitle[]> {
    return this.ActivityModel.find({ _id: { $in: ids } })
      .select('title type author visibility keywords lastUse')
      .lean<ActivityTitle[]>()
      .exec();
  }

  /** To play it, or to give it to a class or to a game. */
  async touch(ids: string[]): Promise<void> {
    if (!ids.length) return;
    await this.ActivityModel.updateMany(
      { _id: { $in: ids }, ...notArchived() },
      { $set: { lastUse: new Date() } },
    ).exec();
  }

  /** The number is only asked for the first time, for those of before. */
  async addPlay(id: string, countAll: () => Promise<number>): Promise<void> {
    const { modifiedCount } = await this.ActivityModel.updateOne(
      { _id: { $eq: id }, plays: { $exists: true } },
      { $inc: { plays: 1 } },
    ).exec();
    if (!modifiedCount) {
      const plays = await countAll();
      await this.ActivityModel.updateOne(
        { _id: { $eq: id } },
        { $set: { plays } },
      ).exec();
    }
    await this.touch([id]);
  }

  /** It leaves the archive. */
  async publishAgain(id: string): Promise<void> {
    await this.ActivityModel.updateOne(
      { _id: { $eq: id } },
      { $set: { lastUse: new Date() } },
    ).exec();
  }

  async findById(id: string): Promise<ActivityDto | null> {
    // With $eq it can only be compared, never read as an operator.
    const data = await this.ActivityModel.findOne({ _id: { $eq: id } }).exec();
    return data;
  }

  findByType(type: string): Promise<ListedActivity[]> {
    return this.list({ ...listed(), type: type as ActivityType });
  }

  /** All of them only for the author. */
  findByUserId(userId: string, all: boolean): Promise<ListedActivity[]> {
    return this.list({ ...(all ? {} : listed()), author: userId });
  }

  /**
   * Nobody can change an activity without an author, but all can play it.
   * Without the author, nobody could open those that were not for everybody.
   */
  async removeAuthor(userId: string): Promise<void> {
    await this.ActivityModel.deleteMany({
      author: userId,
      visibility: Visibility.CLASSES,
    }).exec();
    await this.ActivityModel.updateMany(
      { author: userId },
      { $unset: { author: 1 } },
    ).exec();
  }

  findByKeyword(keyword: string): Promise<ListedActivity[]> {
    return this.list({ ...listed(), keywords: keyword });
  }

  findByLanguage(language: string): Promise<ListedActivity[]> {
    return this.list({
      ...listed(),
      language: language as SupportedLanguages,
    });
  }

  findByTitle(title: string): Promise<ListedActivity[]> {
    return this.list({ ...listed(), title });
  }
}
