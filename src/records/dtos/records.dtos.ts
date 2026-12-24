import { ApiProperty } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';

export abstract class RecordDto {
  @ApiProperty()
  readonly _id: Types.ObjectId;

  @ApiProperty()
  readonly activitiesRecord: ActivityRecord[];

  constructor({ _id, activitiesRecord }: RecordConstructor) {
    this._id = _id;
    this.activitiesRecord = activitiesRecord;
  }
}

export interface RecordConstructor {
  _id: Types.ObjectId;
  activitiesRecord: ActivityRecord[];
}

export interface ActivityRecord {
  activityId: string;
  played: Date;
  time: number;
  points: number;
  points100: number;
  completed: boolean;
  correctAnswers: number;
  wrongAnswers: number;
  totalQuestions: number;
  unanswered: number;
  language: SupportedLanguages;
  details: ActivityRecordDetail[];
}

export interface ActivityRecordDetail {
  question: string;
  correct: boolean;
  incorrect: boolean;
  unanswered: boolean;
}
