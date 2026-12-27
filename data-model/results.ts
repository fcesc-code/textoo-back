import type { ActivityType, Id, Language } from './common.ts';

/**
 * MongoDB, collection `results`: each time that somebody with an account
 * finishes an activity. They are never changed.
 */
export interface Result {
  _id: Id;
  /** Of `users`. */
  user: Id;
  /** Of `activities`. */
  activity: Id;
  /** As they were then: the activity can change or be deleted. */
  type: ActivityType;
  language: Language;
  title: string;
  played: Date;
  seconds: number;
  /** If it was in a group game. */
  game: boolean;
  /** Of `games`. Each player has one result in each game. */
  gameCode?: string;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** The mistakes have already been taken away. */
  points: number;
  maxPoints: number;
  details: AnswerDetail[];
}

export interface AnswerDetail {
  /** The id of the question, or the index of the part of the text. */
  question: string;
  value: 'correct' | 'incorrect' | 'unanswered';
  /** The right answer. */
  right: string;
  /** What was answered, only when it was wrong. */
  given?: string;
}
