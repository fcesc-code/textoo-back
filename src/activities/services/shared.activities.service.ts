import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';

@Injectable()
export class SharedActivitiesService {
  addId<T extends object>(activity: T): T & { _id: Types.ObjectId } {
    return {
      ...activity,
      _id: new Types.ObjectId(),
    };
  }
}
