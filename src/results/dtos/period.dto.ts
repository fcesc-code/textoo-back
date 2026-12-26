import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

const DAY = 24 * 60 * 60 * 1000;

/** The last days. Without them, all the results. */
export class Period {
  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  days?: number;
}

export const since = ({ days }: Period) =>
  new Date(days ? Date.now() - days * DAY : 0);

export const weeksOf = ({ days }: Period) =>
  days ? Math.ceil(days / 7) : undefined;
