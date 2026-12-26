import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { ActivityDto, CommonActivityDto } from '../dtos/activities.dto';
import { ActivityType } from '../dtos/activity.interfaces';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';
import { MODELS } from '../models/activities.models';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class SharedActivitiesRepository {
  constructor(
    @InjectModel(MODELS.shared, DB_ACTIVITIES_COLLECTION)
    private ActivityModel: Model<CommonActivityDto>,
  ) {}

  async findAll(): Promise<ActivityDto[]> {
    const data = await this.ActivityModel.find().exec();
    return data;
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

  async findByType(type: string): Promise<ActivityDto[]> {
    const data = await this.ActivityModel.find({
      type: type as ActivityType,
    }).exec();
    return data;
  }

  async findByUserId(userId: string): Promise<ActivityDto[]> {
    const data = await this.ActivityModel.find({ author: userId }).exec();
    return data;
  }

  /** Nobody can change an activity without an author, but all can play it. */
  async removeAuthor(userId: string): Promise<void> {
    await this.ActivityModel.updateMany(
      { author: userId },
      { $unset: { author: 1 } },
    ).exec();
  }

  async findByKeyword(keyword: string): Promise<ActivityDto[]> {
    const data = await this.ActivityModel.find({
      keywords: keyword,
    }).exec();
    return data;
  }

  async findByLanguage(language: string): Promise<ActivityDto[]> {
    const data = await this.ActivityModel.find({
      language: language as SupportedLanguages,
    }).exec();
    return data;
  }

  async findByTitle(title: string): Promise<ActivityDto[]> {
    const data = await this.ActivityModel.find({ title }).exec();
    return data;
  }
}
