import * as mongoose from 'mongoose';

export const RESULTS = 'results';

const DetailSchema = new mongoose.Schema(
  { question: String, value: String, right: String, given: String },
  { _id: false },
);

/** Each time that someone finishes an activity. */
const ResultSchema = new mongoose.Schema({
  user: String,
  activity: String,
  type: { type: String },
  language: String,
  // As they were then: the activity can change or be deleted.
  title: String,
  played: Date,
  seconds: Number,
  game: Boolean,
  gameCode: String,
  correct: Number,
  incorrect: Number,
  unanswered: Number,
  points: Number,
  maxPoints: Number,
  details: [DetailSchema],
});
ResultSchema.index({ user: 1, played: 1 });
ResultSchema.index({ activity: 1, played: 1 });
// Each player answers once in each game.
ResultSchema.index(
  { gameCode: 1, user: 1 },
  { unique: true, partialFilterExpression: { gameCode: { $exists: true } } },
);

export { ResultSchema };
