import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SharedActivitiesService } from '../services/shared.activities.service';
import { MODELS } from '../models/activities.models';
import { TransformAspectActivityDto } from '../dtos/transform-aspect.activity.dto';
import { ActivityType } from '../dtos/activity.interfaces';
import {
  CreateTransformAspectInput,
  UpdateTransformAspectInput,
} from '../dtos/activity-input.dtos';
import { TypedActivitiesRepository } from './typed.activities.repository';
import { DB_ACTIVITIES_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class TransformAspectActivitiesRepository extends TypedActivitiesRepository<
  TransformAspectActivityDto,
  CreateTransformAspectInput,
  UpdateTransformAspectInput
> {
  constructor(
    @InjectModel(MODELS.transformAspect, DB_ACTIVITIES_COLLECTION)
    model: Model<TransformAspectActivityDto>,
    activitiesService: SharedActivitiesService,
  ) {
    super(ActivityType.TRANSFORM_ASPECT, model, activitiesService);
  }
}
