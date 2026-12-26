import { ApiProperty } from '@nestjs/swagger';
import {
  AbstractActivityConstructor,
  ActivityType,
  Font,
  Level,
  Score,
  Timestamps,
  Visibility,
} from './activity.interfaces';
import { SupportedLanguages } from './../../shared/interfaces/global.interfaces';

export abstract class ActivityDto {
  @ApiProperty()
  readonly type: ActivityType;

  @ApiProperty()
  timestamps: Timestamps;

  @ApiProperty()
  readonly scores: Score;

  @ApiProperty()
  readonly author: string;

  @ApiProperty()
  readonly language: SupportedLanguages;

  @ApiProperty()
  readonly task: string;

  @ApiProperty()
  readonly font: Font;

  @ApiProperty()
  readonly title: string;

  @ApiProperty()
  keywords: string[];

  @ApiProperty({ enum: Visibility })
  readonly visibility?: Visibility;

  @ApiProperty({ enum: Level })
  readonly level?: Level;

  @ApiProperty()
  readonly variety?: string;

  /** How many times it has been finished. */
  @ApiProperty()
  plays?: number;

  /** The last time that somebody played it or gave it to a class. */
  @ApiProperty()
  lastUse?: Date;

  constructor({
    type,
    language,
    author,
    task,
    font,
    title,
    scores,
  }: AbstractActivityConstructor) {
    this.type = type;
    this.language = language;
    this.author = author;
    this.task = task;
    this.font = font;
    this.title = title;
    this.scores = scores;
  }
}
