import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

class ChoiceInput {
  @ApiProperty()
  @IsString()
  @MaxLength(100)
  question: string;

  /** The place of the option in its question, from 0. */
  @ApiProperty()
  @IsInt()
  @Min(0)
  option: number;
}

class SelectionInput {
  @ApiProperty()
  @IsInt()
  @Min(0)
  start: number;

  /** The last letter, included. */
  @ApiProperty()
  @IsInt()
  @Min(0)
  end: number;
}

class TextInput {
  /** The number of the sentence, from 1. */
  @ApiProperty()
  @IsString()
  @MaxLength(100)
  question: string;

  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  text: string;
}

/** What was answered. The API says what is right. */
export class ResultInput {
  @ApiProperty()
  @IsMongoId()
  activityId: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(86_400)
  seconds: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  game?: boolean;

  @ApiProperty({ type: [ChoiceInput], required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ChoiceInput)
  choices?: ChoiceInput[];

  @ApiProperty({ type: [SelectionInput], required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => SelectionInput)
  selections?: SelectionInput[];

  @ApiProperty({ type: [TextInput], required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => TextInput)
  texts?: TextInput[];
}
