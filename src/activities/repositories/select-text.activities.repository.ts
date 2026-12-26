import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { SharedActivitiesService } from '../services/shared.activities.service';
import { MODELS } from '../models/activities.models';
import { SelectTextActivityDto } from '../dtos/select-text-activity.dto';
import { ActivityType } from '../dtos/activity.interfaces';
import {
  CreateSelectTextInput,
  UpdateSelectTextInput,
} from '../dtos/activity-input.dtos';
import { TypedActivitiesRepository } from './typed.activities.repository';

@Injectable()
export class SelectTextActivitiesRepository extends TypedActivitiesRepository<
  SelectTextActivityDto,
  CreateSelectTextInput,
  UpdateSelectTextInput
> {
  constructor(
    @InjectModel(MODELS.selectText)
    model: Model<SelectTextActivityDto>,
    activitiesService: SharedActivitiesService,
  ) {
    super(ActivityType.SELECT_TEXT, model, activitiesService);
  }
}
