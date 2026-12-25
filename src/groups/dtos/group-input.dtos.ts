import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { Trim } from '../../shared/validation/trim';

export class CreateGroupInput {
  @ApiProperty()
  @Trim()
  @IsString()
  @Length(1, 100)
  alias: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  avatar?: string;

  @ApiProperty()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  users?: string[];

  @ApiProperty()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  activitiesRecord?: string[];
}

export class UpdateGroupInput extends PartialType(CreateGroupInput) {}
