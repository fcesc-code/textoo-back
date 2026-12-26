import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { SupportedLanguages } from '../../shared/interfaces/global.interfaces';

/** Without it, all the languages. */
export class LanguageFilter {
  @ApiProperty({ enum: SupportedLanguages, required: false })
  @IsOptional()
  @IsEnum(SupportedLanguages)
  language?: SupportedLanguages;
}
