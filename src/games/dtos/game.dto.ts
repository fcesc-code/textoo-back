import { ApiProperty, OmitType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsISO8601,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ResultInput } from '../../results/dtos/result-input.dto';
import { CLASS_SIZE } from '../../shared/constants/class-size';
import { Trim } from '../../shared/validation/trim';

export class GameInput {
  @ApiProperty()
  @Trim()
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  title: string;

  @ApiProperty()
  @IsMongoId()
  activityId: string;

  /** With the time zone, so that it starts at once for everybody. */
  @ApiProperty()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  start: string;

  /** In seconds. Without a limit, 0. */
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(86_400)
  maxTime: number;

  /** Of who organizes the game. Its students are invited. */
  @ApiProperty()
  @IsOptional()
  @IsMongoId()
  classId?: string;

  /** Only those of a class can count for its mark. */
  @ApiProperty()
  @IsOptional()
  @IsBoolean()
  gradable?: boolean;

  /** Other people who are invited. Everybody can come in with the code. */
  @ApiProperty({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(CLASS_SIZE)
  @ArrayUnique()
  @IsMongoId({ each: true })
  players?: string[];
}

export class GradableInput {
  @ApiProperty()
  @IsBoolean()
  gradable: boolean;
}

/** The game says which activity it is. */
export class GameAnswerInput extends OmitType(ResultInput, [
  'activityId',
  'game',
] as const) {}
