import * as mongoose from 'mongoose';

export const CLASSES = 'classes';

export interface Member {
  user: string;
  joined: Date;
}

/** When an activity was given to the class, and if it counts for the mark. */
export interface Assignment {
  activity: string;
  /** As they were then: later they can change, or be deleted. */
  title: string;
  type: string;
  assigned: Date;
  gradable: boolean;
}

/** What a class says about itself, besides its name. */
export interface ClassSettings {
  subject?: string;
  /** Of the school, such as 2026-2027. */
  course?: string;
  /** With the two letters of the ISO 3166. */
  country?: string;
}

export interface ClassDocument extends ClassSettings {
  _id: string;
  name: string;
  owner: string;
  /** What the students write to join. */
  code: string;
  created: Date;
  members: Member[];
  /** The activities to do, in their order. */
  activities: string[];
  /** Those of before do not have it. */
  assignments?: Assignment[];
}

const MemberSchema = new mongoose.Schema(
  { user: String, joined: Date },
  { _id: false },
);

const AssignmentSchema = new mongoose.Schema(
  {
    activity: String,
    title: String,
    // A field with this name needs to say it like this.
    type: { type: String },
    assigned: Date,
    gradable: Boolean,
  },
  { _id: false },
);

const ClassSchema = new mongoose.Schema({
  name: { type: String, trim: true },
  owner: { type: String, index: true },
  code: { type: String, unique: true },
  created: Date,
  members: [MemberSchema],
  activities: [String],
  assignments: [AssignmentSchema],
  subject: { type: String, trim: true },
  course: String,
  country: String,
});
ClassSchema.index({ 'members.user': 1 });

export { ClassSchema };
