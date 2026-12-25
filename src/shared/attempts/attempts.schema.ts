import * as mongoose from 'mongoose';

const AttemptsSchema = new mongoose.Schema({
  _id: String,
  count: Number,
  // MongoDB deletes the document at this time.
  expires: { type: Date, index: { expireAfterSeconds: 0 } },
});

export { AttemptsSchema };
