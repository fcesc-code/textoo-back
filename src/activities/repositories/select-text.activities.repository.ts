import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SharedActivitiesService } from '../services/shared.activities.service';
import { MODELS } from '../models/activities.models';
import { SelectTextActivityDto } from '../dtos/select-text-activity.dto';
import {
  CreatePositionsActivityInput,
  UpdatePositionsActivityInput,
} from '../dtos/activity-input.dtos';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class SelectTextActivitiesRepository {
  constructor(
    @InjectModel(MODELS.selectText, DB_ACTIVITIES_COLLECTION)
    private SelectTextActivityModel: Model<SelectTextActivityDto>,
    private activitiesService: SharedActivitiesService,
  ) {}

  async create(
    activity: CreatePositionsActivityInput & { author: string },
  ): Promise<SelectTextActivityDto> {
    const activityWithId = this.activitiesService.addId(activity);
    const data: SelectTextActivityDto =
      await this.SelectTextActivityModel.create(activityWithId);
    return data;
  }

  async delete(id: string): Promise<SelectTextActivityDto> {
    const data: SelectTextActivityDto =
      await this.SelectTextActivityModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(
    activityId: string,
    changes: UpdatePositionsActivityInput,
  ): Promise<SelectTextActivityDto> {
    // The document only accepts the fields of the schema, never operators.
    const document =
      await this.SelectTextActivityModel.findById(activityId).exec();
    if (!document) return null;
    document.set(changes);
    return await document.save();
  }
}
