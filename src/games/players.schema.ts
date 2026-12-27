import * as mongoose from 'mongoose';

export const PLAYERS = 'players';

/** Who is in each game, and their last sign of life. */
const PlayersSchema = new mongoose.Schema({
  game: String,
  user: String,
  alias: String,
  avatar: String,
  online: Boolean,
  seen: Date,
  /** What they play, and while they do. */
  activity: String,
  from: Date,
  until: Date,
  // MongoDB deletes the document at this time.
  expires: { type: Date, index: { expireAfterSeconds: 0 } },
});
PlayersSchema.index({ game: 1, user: 1 }, { unique: true });

PlayersSchema.index({ activity: 1, until: 1 });
PlayersSchema.index({ user: 1, until: 1 });

export { PlayersSchema };
