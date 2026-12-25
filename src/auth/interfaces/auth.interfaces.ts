export interface JWTPayload {
  _id: string;
  /** Changing the password closes the sessions of the previous versions. */
  sessionVersion: number;
}
