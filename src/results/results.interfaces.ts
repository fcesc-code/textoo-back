export type AnswerValue = 'correct' | 'incorrect' | 'unanswered';

export interface AnswerDetail {
  /** The id of the question, or the index of the fragment. */
  question: string;
  value: AnswerValue;
  /** The right answer. */
  right: string;
  /** What was answered, only when it was wrong. */
  given?: string;
}

export interface Grade {
  correct: number;
  incorrect: number;
  unanswered: number;
  details: AnswerDetail[];
  /** How many right answers the mistakes take away. */
  penalty: number;
}

export interface Result extends Omit<Grade, 'penalty'> {
  _id: string;
  user: string;
  activity: string;
  type: string;
  language: string;
  title: string;
  played: Date;
  seconds: number;
  /** Played in a group game. */
  game: boolean;
  /** The group game where it counts. */
  gameCode?: string;
  points: number;
  maxPoints: number;
}
