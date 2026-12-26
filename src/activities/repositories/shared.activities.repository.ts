import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { ActivityDto, CommonActivityDto } from '../dtos/activities.dto';
import { ActivityType } from '../dtos/activity.interfaces';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';
import { MODELS } from '../models/activities.models';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

/** What the lists show. The texts are asked for one by one, to play them. */
const LISTED =
  'title task type language keywords font author scores timestamps';

export type ListedActivity = Pick<
  CommonActivityDto,
  '_id' | 'title' | 'task' | 'type' | 'language' | 'keywords' | 'font'
>;

@Injectable()
export class SharedActivitiesRepository {
  constructor(
    @InjectModel(MODELS.shared, DB_ACTIVITIES_COLLECTION)
    private ActivityModel: Model<CommonActivityDto>,
  ) {}

  findAll(): Promise<ListedActivity[]> {
    return this.list({});
  }

  /** Some old activities have sentences without a text. */
  findPlayable(): Promise<ListedActivity[]> {
    return this.list({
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
  async findTitles(
    ids: string[],
  ): Promise<{ _id: string; title: string; type: string }[]> {
    return this.ActivityModel.find({ _id: { $in: ids } })
      .select('title type')
      .lean<{ _id: string; title: string; type: string }[]>()
      .exec();
  }

  async findById(id: string): Promise<ActivityDto | null> {
    // With $eq it can only be compared, never read as an operator.
    const data = await this.ActivityModel.findOne({ _id: { $eq: id } }).exec();
    return data;
  }

  findByType(type: string): Promise<ListedActivity[]> {
    return this.list({ type: type as ActivityType });
  }

  findByUserId(userId: string): Promise<ListedActivity[]> {
    return this.list({ author: userId });
  }

  /** Nobody can change an activity without an author, but all can play it. */
  async removeAuthor(userId: string): Promise<void> {
    await this.ActivityModel.updateMany(
      { author: userId },
      { $unset: { author: 1 } },
    ).exec();
  }

  findByKeyword(keyword: string): Promise<ListedActivity[]> {
    return this.list({ keywords: keyword });
  }

  findByLanguage(language: string): Promise<ListedActivity[]> {
    return this.list({
      language: language as SupportedLanguages,
    });
  }

  findByTitle(title: string): Promise<ListedActivity[]> {
    return this.list({ title });
  }
}
