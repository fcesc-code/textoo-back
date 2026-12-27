import type { ActivityType, Id } from './common.ts';

/** MongoDB, collection `classes`. */
export interface Class {
  _id: Id;
  name: string;
  /** Of `users`: who teaches it. */
  owner: Id;
  /** What the students write to join. No other class has it. */
  code: string;
  created: Date;
  subject?: string;
  /** Two years, such as 2026-2027. Empty: not said. */
  course?: string;
  /** With the two letters of the ISO 3166. Empty: not said. */
  country?: string;
  /** The students. There can be 50. */
  members: { user: Id; joined: Date }[];
  /** Of `activities`: those to do, in their order. */
  activities: Id[];
  /** The activities given before this was kept are not here: they do not count. */
  assignments?: Assignment[];
}

/** When an activity was given to the class. */
export interface Assignment {
  activity: Id;
  /** As they were then: later they can change, or be deleted. */
  title: string;
  type: ActivityType;
  /** Not known for those of before. */
  assigned: Date | null;
  /** If it counts for the mark. */
  gradable: boolean;
}
