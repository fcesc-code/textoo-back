import type { ActivityType, Id, Language } from './common.ts';

/**
 * Firestore, collection `games`, in the project `textoo`. The id of the
 * document is the code of the game. The browsers read it at once when it
 * changes, and only the API writes it. It never has the solutions.
 */
export interface Game {
  title: string;
  /** Of `classes`, if a class plays it. */
  classId?: Id;
  /** If it counts for the mark of the class. */
  gradable?: boolean;
  /** When it was made, as an ISO 8601 text. */
  assigned?: string;
  info: {
    /** Of `activities`. The rest is as it was then. */
    activityId: Id;
    activityTitle: string;
    language: Language;
    keywords: string[];
    type: ActivityType;
  };
  status: {
    /** Of `users`: who made it. */
    organizer: Id;
    scheduled: boolean;
    started: boolean;
    closed: boolean;
    /** In seconds. Without a limit, it is 0. */
    maxTime: number;
    /** As an ISO 8601 text, with the time zone. */
    start: string;
  };
  players: GamePlayer[];
  groupScores: GroupScore;
}

export interface GamePlayer {
  /** Of `users`. The other two are as they were then. */
  userId: Id;
  userAlias: string;
  userAvatar: string;
  online: boolean;
  /** For playing in teams, which cannot be done yet: always empty. */
  teamId: string;
  teamAlias: string;
  teamAvatar: string;
  teamColor: string;
}

export interface GroupScore {
  /** From 0 to 100, of those who have answered. */
  average: {
    correct: number;
    incorrect: number;
    answered: number;
    unanswered: number;
  };
  points: { average: number; highest: number };
  participants: number;
  leaderboard: { userId: Id; userAlias: string; points: number }[];
}
