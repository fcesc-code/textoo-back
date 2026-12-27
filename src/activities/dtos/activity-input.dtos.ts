import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  SupportedLanguages,
  VARIETIES,
} from './../../shared/interfaces/global.interfaces';

import { Level, Visibility } from './activity.interfaces';

const MAX_TEXT = 100_000;

class ScoresInput {
  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(100)
  scorePerQuestion: number;

  /** In minutes. There is no limit when it is 0. */
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(1440)
  timeToComplete: number;
}

/** Where the text comes from. */
class FontInput {
  @ApiProperty()
  @IsOptional()
  @IsBoolean()
  display: boolean;

  @ApiProperty()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  author: string;

  @ApiProperty()
  @IsOptional()
  @IsInt()
  year: number;

  @ApiProperty()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  work: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reference: string;
}

class OptionInput {
  @ApiProperty()
  @IsString()
  @Length(1, 500)
  text: string;

  @ApiProperty()
  @IsBoolean()
  correct: boolean;

  @ApiProperty()
  @IsInt()
  @Min(0)
  index: number;
}

class BestOptionQuestionInput {
  @ApiProperty()
  @IsString()
  @Length(1, 50)
  id: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  position: number;

  @ApiProperty({ type: [OptionInput] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => OptionInput)
  options: OptionInput[];
}

class PositionInput {
  @ApiProperty()
  @IsInt()
  @Min(0)
  start: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  end: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  index: number;
}

class TransformAspectQuestionInput {
  @ApiProperty()
  @IsInt()
  @Min(0)
  start: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  end: number;

  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  providedText: string;

  @ApiProperty()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @Length(1, 1000, { each: true })
  validSolutions: string[];
}

/**
 * The author, the type and the dates are not here: the author is always who
 * has the session, the type is the one of the address, and the API sets dates.
 */
class ActivityInput {
  @ApiProperty()
  @IsString()
  @Length(1, 200)
  title: string;

  @ApiProperty({ enum: SupportedLanguages })
  @IsEnum(SupportedLanguages)
  language: SupportedLanguages;

  @ApiProperty({ enum: Visibility })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility;

  /** Without one, it is empty. */
  @ApiProperty({ enum: Level })
  @IsOptional()
  @IsIn(['', ...Object.values(Level)])
  level?: Level | '';

  /** Of its language, or empty. */
  @ApiProperty()
  @IsOptional()
  @IsIn(['', ...Object.values(VARIETIES).flat()])
  variety?: string;

  @ApiProperty()
  @IsString()
  @Length(1, MAX_TEXT)
  text: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  task: string;

  @ApiProperty({ type: ScoresInput })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => ScoresInput)
  scores: ScoresInput;

  @ApiProperty({ type: FontInput })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => FontInput)
  font: FontInput;

  @ApiProperty()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  keywords: string[];
}

export class CreateBestOptionInput extends ActivityInput {
  @ApiProperty({ type: [BestOptionQuestionInput] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BestOptionQuestionInput)
  questions: BestOptionQuestionInput[];
}

export class UpdateBestOptionInput extends PartialType(CreateBestOptionInput) {}

export class CreateSelectTextInput extends ActivityInput {
  @ApiProperty({ type: [PositionInput] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PositionInput)
  positions: PositionInput[];
}

export class UpdateSelectTextInput extends PartialType(CreateSelectTextInput) {}

export class CreateTransformAspectInput extends ActivityInput {
  @ApiProperty({ type: [TransformAspectQuestionInput] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TransformAspectQuestionInput)
  questions: TransformAspectQuestionInput[];
}

export class UpdateTransformAspectInput extends PartialType(
  CreateTransformAspectInput,
) {}
