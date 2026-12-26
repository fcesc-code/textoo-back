import * as mongoose from 'mongoose';

export const TURNS = 'turns';

const TurnsSchema = new mongoose.Schema({
  _id: String,
  /** How many times it has been asked for. */
  asked: Number,
  /** Somebody is doing it until then. */
  busy: Date,
  // MongoDB deletes the document at this time.
  expires: { type: Date, index: { expireAfterSeconds: 0 } },
});

export { TurnsSchema };
