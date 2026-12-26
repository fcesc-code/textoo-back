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
  // MongoDB deletes the document at this time.
  expires: { type: Date, index: { expireAfterSeconds: 0 } },
});
PlayersSchema.index({ game: 1, user: 1 }, { unique: true });

export { PlayersSchema };
