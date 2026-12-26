import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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
import { IsNewPassword } from '../../shared/validation/password';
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

  @ApiProperty()
  @IsNewPassword()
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
  likedActivities?: string[];
}

/** The password has its own address, which asks for the current one. */
export class UpdateUserInput extends PartialType(
  OmitType(CreateUserInput, ['password']),
) {}
