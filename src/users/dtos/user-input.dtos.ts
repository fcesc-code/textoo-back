import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';
import { Trim } from '../../shared/validation/trim';

export class PreferencesInput {
  @ApiProperty({ enum: SupportedLanguages })
  @IsEnum(SupportedLanguages)
  language: SupportedLanguages;
}

/** What people can say about themselves: the roles are not here on purpose. */
export class CreateUserInput {
  @ApiProperty()
  @Trim()
  @IsString()
  @Length(5, 25)
  alias: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  avatar: string;

  @ApiProperty()
  @Trim()
  @IsEmail()
  email: string;

  // bcrypt ignores what comes after 72 characters.
  @ApiProperty()
  @IsString()
  @Length(8, 72)
  password: string;

  @ApiProperty()
  @IsOptional()
  @ValidateNested()
  @Type(() => PreferencesInput)
  preferences?: PreferencesInput;

  @ApiProperty()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  activeGroups?: string[];

  @ApiProperty()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1000)
  @IsString({ each: true })
  likedActivities?: string[];
}

export class UpdateUserInput extends PartialType(CreateUserInput) {
  // The profile form sends an empty password when it does not change.
  @Transform(({ value }) => (value === '' ? undefined : value))
  password?: string;
}
