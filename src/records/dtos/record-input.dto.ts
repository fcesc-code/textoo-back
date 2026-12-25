import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsObject } from 'class-validator';
import { ActivityRecord } from './records.dtos';

export class RecordInput {
  @ApiProperty()
  @IsArray()
  @ArrayMaxSize(10_000)
  @IsObject({ each: true })
  activitiesRecord: ActivityRecord[];
}
