import * as mongoose from 'mongoose';

export const CLASSES = 'classes';

export interface Member {
  user: string;
  joined: Date;
}

export interface ClassDocument {
  _id: string;
  name: string;
  owner: string;
  /** What the students write to join. */
  code: string;
  created: Date;
  members: Member[];
  /** The activities to do, in their order. */
  activities: string[];
}

const MemberSchema = new mongoose.Schema(
  { user: String, joined: Date },
  { _id: false },
);

const ClassSchema = new mongoose.Schema({
  name: { type: String, trim: true },
  owner: { type: String, index: true },
  code: { type: String, unique: true },
  created: Date,
  members: [MemberSchema],
  activities: [String],
});
ClassSchema.index({ 'members.user': 1 });

export { ClassSchema };
