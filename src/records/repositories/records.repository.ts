import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { RecordDto } from '../dtos/records.dtos';
import { DB_RECORDS_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class RecordsRepository {
  constructor(
    @InjectModel(DB_RECORDS_COLLECTION, DB_RECORDS_COLLECTION)
    private RecordModel: Model<RecordDto>,
  ) {}

  async findByActivityAndUser(
    userId: string,
    activityId: string,
  ): Promise<RecordDto[]> {
    const data = await this.RecordModel.find({
      $and: [
        { _id: userId },
        {
          activitiesRecord: { activityId } as any,
        },
      ],
    }).exec();
    return data;
  }

  async findByLanguageAndUser(
    userId: string,
    language: string,
  ): Promise<RecordDto[]> {
    const data = await this.RecordModel.find({
      $and: [
        { _id: userId },
        {
          activitiesRecord: { language } as any,
        },
      ],
    }).exec();
    return data;
  }

  async findById(id: string): Promise<RecordDto | null> {
    const data = await this.RecordModel.findById(id).exec();
    return data;
  }

  async create(record: RecordDto): Promise<RecordDto> {
    const data = await this.RecordModel.create(record);
    return data;
  }

  async delete(id: string): Promise<RecordDto | null> {
    const data = await this.RecordModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(
    recordId: string,
    changes: Partial<RecordDto>,
  ): Promise<RecordDto | null> {
    // The document only accepts the fields of the schema, never operators.
    const document = await this.RecordModel.findById(recordId).exec();
    if (!document) return null;
    document.set(changes);
    return await document.save();
  }
}
