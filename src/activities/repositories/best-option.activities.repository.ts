import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SharedActivitiesService } from '../services/shared.activities.service';
import { MODELS } from '../models/activities.models';
import { BestOptionActivityDto } from '../dtos/best-option.activity.dto';
import {
  CreateQuestionsActivityInput,
  UpdateQuestionsActivityInput,
} from '../dtos/activity-input.dtos';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class BestOptionActivitiesRepository {
  constructor(
    @InjectModel(MODELS.bestOption, DB_ACTIVITIES_COLLECTION)
    private BestOptionActivityModel: Model<BestOptionActivityDto>,
    private activitiesService: SharedActivitiesService,
  ) {}

  async create(
    activity: CreateQuestionsActivityInput & { author: string },
  ): Promise<BestOptionActivityDto> {
    const activityWithId = this.activitiesService.addId(activity);
    const data: BestOptionActivityDto =
      await this.BestOptionActivityModel.create(activityWithId);
    return data;
  }

  async delete(id: string): Promise<BestOptionActivityDto> {
    const data: BestOptionActivityDto =
      await this.BestOptionActivityModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(
    activityId: string,
    changes: UpdateQuestionsActivityInput,
  ): Promise<BestOptionActivityDto> {
    // The document only accepts the fields of the schema, never operators.
    const document =
      await this.BestOptionActivityModel.findById(activityId).exec();
    if (!document) return null;
    document.set(changes);
    return await document.save();
  }
}
