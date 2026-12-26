import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Something that failed in the page of someone. Nothing about who. */
export class SiteErrorInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  message: string;

  @ApiProperty()
  @IsString()
  @MaxLength(3000)
  stack: string;

  /** The address inside the site. */
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  page: string;
}
