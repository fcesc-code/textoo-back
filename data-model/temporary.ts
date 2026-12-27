import type { Id } from './common.ts';

/** What MongoDB deletes by itself, at the time that `expires` says. */
interface Temporary {
  expires: Date;
}

/**
 * MongoDB, collection `players`: who is in each game. It is apart from `games`
 * because many come in at once. It is deleted 30 days after the game.
 */
export interface Player extends Temporary {
  _id: Id;
  /** Of `games`. A user is only once in each one. */
  game: string;
  /** Of `users`. */
  user: Id;
  alias: string;
  avatar: string;
  online: boolean;
  /** The last sign of life. */
  seen?: Date;
  /** What they play, and while they do. */
  activity: Id;
  from: Date;
  until: Date;
}

/**
 * MongoDB, collection `turns`: for only one to do the work that many ask for
 * at once. It is deleted after an hour.
 */
export interface Turn extends Temporary {
  /** The name of the work. */
  _id: string;
  asked: number;
  busy: Date;
}

/**
 * MongoDB, collection `attempts`: how many times something has been tried, to
 * limit it. It is deleted when its period ends.
 */
export interface Attempts extends Temporary {
  /** A hash: it does not say who it is about. */
  _id: string;
  count: number;
}
