import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SharedActivitiesService } from '../services/shared.activities.service';
import { MODELS } from '../models/activities.models';
import { BestOptionActivityDto } from '../dtos/best-option.activity.dto';
import { ActivityType } from '../dtos/activity.interfaces';
import {
  CreateBestOptionInput,
  UpdateBestOptionInput,
} from '../dtos/activity-input.dtos';
import { TypedActivitiesRepository } from './typed.activities.repository';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class BestOptionActivitiesRepository extends TypedActivitiesRepository<
  BestOptionActivityDto,
  CreateBestOptionInput,
  UpdateBestOptionInput
> {
  constructor(
    @InjectModel(MODELS.bestOption, DB_ACTIVITIES_COLLECTION)
    model: Model<BestOptionActivityDto>,
    activitiesService: SharedActivitiesService,
  ) {
    super(ActivityType.BEST_OPTION, model, activitiesService);
  }
}
