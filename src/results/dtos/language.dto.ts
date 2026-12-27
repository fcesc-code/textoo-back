import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsEnum, IsOptional } from 'class-validator';
import { SupportedLanguages } from '../../shared/interfaces/global.interfaces';

/** One or more, such as `language=ca&language=en`. Without it, all of them. */
export class LanguageFilter {
  @ApiProperty({ enum: SupportedLanguages, isArray: true, required: false })
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? value : [value].flat()))
  @IsArray()
  @IsEnum(SupportedLanguages, { each: true })
  language?: SupportedLanguages[];
}
