import type { Id, Language } from './common.ts';

/** MongoDB, collection `users`. */
export interface User {
  _id: Id;
  /** What the others see. Nobody else has it. */
  alias: string;
  /** Nobody else has it. Only its owner sees it. */
  email: string;
  /** Only its hash. The API never sends it. */
  password: string;
  avatar?: string;
  /** Not used to give permissions: anybody can learn and teach. */
  roles: string[];
  /** Of `activities`: those with a star. */
  likedActivities: Id[];
  preferences?: { _id?: Id; language: Language };
  /** It changes to close all the sessions. The API never sends it. */
  sessionVersion: number;
}
