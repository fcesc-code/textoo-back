export interface Player {
  teamId: string;
  teamAlias: string;
  teamAvatar: string;
  teamColor: string;
  userId: string;
  userAlias: string;
  userAvatar: string;
  online: boolean;
}

export interface GroupScore {
  /** Percentages, from 0 to 100, of those who have answered. */
  average: {
    correct: number;
    incorrect: number;
    answered: number;
    unanswered: number;
  };
  points: { average: number; highest: number };
  participants: number;
  leaderboard: { userId: string; userAlias: string; points: number }[];
}

/** What everybody who has the code can see. */
export interface Game {
  title: string;
  /** The class that plays it, if there is one. */
  classId?: string;
  /** If it counts for the mark of the class. */
  gradable?: boolean;
  /** When it was made. */
  assigned?: string;
  info: {
    activityId: string;
    activityTitle: string;
    language: string;
    keywords: string[];
    type: string;
  };
  status: {
    organizer: string;
    scheduled: boolean;
    started: boolean;
    closed: boolean;
    /** In seconds. Without a limit, it is 0. */
    maxTime: number;
    /** With the time zone. */
    start: string;
  };
  players: Player[];
  groupScores: GroupScore;
}
