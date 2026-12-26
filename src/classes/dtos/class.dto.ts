import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../../shared/validation/trim';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateBy,
} from 'class-validator';

const isCourse = (value: unknown) => {
  if (value === '') return true;
  const [, from, to] = /^(\d{4})-(\d{4})$/.exec(String(value)) ?? [];
  return !!from && Number(to) === Number(from) + 1;
};

const IsCourse = () =>
  ValidateBy({
    name: 'isCourse',
    validator: {
      validate: isCourse,
      defaultMessage: () => 'course must be like 2026-2027',
    },
  });

export class ClassInput {
  @ApiProperty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(80)
  subject?: string;

  /** Two years, one after the other. It can be left empty. */
  @ApiProperty()
  @IsOptional()
  @IsCourse()
  course?: string;

  @ApiProperty()
  @IsOptional()
  @Matches(/^([A-Z]{2})?$/)
  country?: string;
}

export class JoinInput {
  /** Also in lower case or with spaces. */
  @ApiProperty()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/\s/g, '').toUpperCase() : value,
  )
  @Matches(/^[A-Z2-9]{6}$/)
  code: string;
}

export class ClassActivitiesInput {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsMongoId({ each: true })
  activities: string[];

  /** Those that count for the mark. Without it, they stay as they are. */
  @ApiProperty({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsMongoId({ each: true })
  gradable?: string[];
}
