import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';
import { ActivityType, Font, Score, Timestamps } from './activity.interfaces';

/** The author is not here: it is always who has the session. */
class ActivityInput {
  @ApiProperty()
  @IsString()
  @Length(1, 200)
  title: string;

  @ApiProperty({ enum: ActivityType })
  @IsEnum(ActivityType)
  type: ActivityType;

  @ApiProperty({ enum: SupportedLanguages })
  @IsEnum(SupportedLanguages)
  language: SupportedLanguages;

  @ApiProperty()
  @IsString()
  @MaxLength(100_000)
  text: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  task: string;

  @ApiProperty()
  @IsOptional()
  @IsObject()
  scores: Score;

  @ApiProperty()
  @IsOptional()
  @IsObject()
  timestamps: Timestamps;

  @ApiProperty()
  @IsOptional()
  @IsObject()
  font: Font;

  @ApiProperty()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  keywords: string[];
}

export class CreateQuestionsActivityInput extends ActivityInput {
  @ApiProperty()
  @IsArray()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  questions: any[];
}

export class UpdateQuestionsActivityInput extends PartialType(
  CreateQuestionsActivityInput,
) {}

export class CreatePositionsActivityInput extends ActivityInput {
  @ApiProperty()
  @IsArray()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  positions: any[];
}

export class UpdatePositionsActivityInput extends PartialType(
  CreatePositionsActivityInput,
) {}
