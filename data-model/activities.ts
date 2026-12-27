import type { ActivityType, Id, Language, Variety } from './common.ts';

/** MongoDB, collection `activities`. The three types are in the same one. */
export type Activity =
  BestOptionActivity | SelectTextActivity | TransformAspectActivity;

export interface BaseActivity {
  _id: Id;
  type: ActivityType;
  title: string;
  /** What has to be done. */
  task: string;
  /** Of `users`. Missing when the account was deleted: the public ones stay. */
  author?: Id;
  language: Language;
  /** For whom the author says that it is. Empty or missing: not said. */
  level?: '' | 'secondary' | 'university';
  /** Of its language. Empty or missing: the language in general. */
  variety?: '' | Variety;
  /** Without it, it is public. `classes`: only for those of the author. */
  visibility?: 'public' | 'classes';
  /** HTML. It is never trimmed: the positions count from its start. */
  text: string;
  keywords: string[];
  scores: {
    scorePerQuestion: number;
    /** In seconds. Without a limit, it is 0. */
    timeToComplete: number;
  };
  /** Where the text comes from. */
  font?: {
    /** If the page shows it. */
    display: boolean;
    author: string;
    year: number;
    work: string;
    reference: string;
  };
  timestamps: { created: Date; modified: Date };
  /** Missing until it is counted for the first time, from `results`. */
  plays?: number;
  /**
   * The last time that it was played, given to a class or published. After 400
   * days it is archived: that is worked out from here, and not kept.
   * Missing: it counts from the 27th of December of 2026.
   */
  lastUse?: Date;
}

/** Choosing the right option in each gap. */
export interface BestOptionActivity extends BaseActivity {
  type: 'best_option';
  questions: {
    _id?: Id;
    id: string;
    /** Where the gap is in the text. */
    position: number;
    options: { _id?: Id; index: number; text: string; correct: boolean }[];
  }[];
}

/** Selecting some parts of the text. */
export interface SelectTextActivity extends BaseActivity {
  type: 'select_text';
  /** The right parts, in characters of the text. */
  positions: { _id?: Id; index: number; start: number; end: number }[];
}

/** Writing sentences again in another way. */
export interface TransformAspectActivity extends BaseActivity {
  type: 'transform_aspect';
  questions: {
    _id?: Id;
    start: number;
    end: number;
    providedText: string;
    /** Any of them is right. */
    validSolutions: string[];
  }[];
}
