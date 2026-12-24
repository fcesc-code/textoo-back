import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { NewActivityDto } from '../dtos/activities.dto';

@Injectable()
export class SharedActivitiesService {
  addId<T extends NewActivityDto>(activity: T): T & { _id: Types.ObjectId } {
    return {
      ...activity,
      _id: new Types.ObjectId(),
    };
  }
}
