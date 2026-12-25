import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SharedActivitiesService } from '../services/shared.activities.service';
import { MODELS } from '../models/activities.models';
import { TransformAspectActivityDto } from '../dtos/transform-aspect.activity.dto';
import {
  CreateQuestionsActivityInput,
  UpdateQuestionsActivityInput,
} from '../dtos/activity-input.dtos';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class TransformAspectActivitiesRepository {
  constructor(
    @InjectModel(MODELS.bestOption, DB_ACTIVITIES_COLLECTION)
    private TransformAspectActivityModel: Model<TransformAspectActivityDto>,
    private activitiesService: SharedActivitiesService,
  ) {}

  async create(
    activity: CreateQuestionsActivityInput & { author: string },
  ): Promise<TransformAspectActivityDto> {
    const activityWithId = this.activitiesService.addId(activity);
    const data: TransformAspectActivityDto =
      await this.TransformAspectActivityModel.create(activityWithId);
    return data;
  }

  async delete(id: string): Promise<TransformAspectActivityDto> {
    const data: TransformAspectActivityDto =
      await this.TransformAspectActivityModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(
    activityId: string,
    changes: UpdateQuestionsActivityInput,
  ): Promise<TransformAspectActivityDto> {
    // The document only accepts the fields of the schema, never operators.
    const document =
      await this.TransformAspectActivityModel.findById(activityId).exec();
    if (!document) return null;
    document.set(changes);
    return await document.save();
  }
}
