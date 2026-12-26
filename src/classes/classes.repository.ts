import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CLASSES, ClassDocument, ClassSettings } from './classes.schema';
import { newCode } from './code';

const DUPLICATED = 11000;

@Injectable()
export class ClassesRepository {
  constructor(
    @InjectModel(CLASSES)
    private ClassModel: Model<ClassDocument>,
  ) {}

  async create(
    owner: string,
    settings: ClassSettings & { name: string },
  ): Promise<ClassDocument> {
    for (let attempt = 1; ; attempt++) {
      try {
        const created = await this.ClassModel.create({
          ...settings,
          owner,
          code: newCode(),
          created: new Date(),
          members: [],
          activities: [],
        });
        return created.toObject();
      } catch (error: any) {
        // Another class has the same code: with a new one it will work.
        if (error?.code !== DUPLICATED || attempt === 5) throw error;
      }
    }
  }

  async findById(id: string): Promise<ClassDocument | null> {
    return this.ClassModel.findOne({ _id: { $eq: id } })
      .lean<ClassDocument>()
      .exec();
  }

  async findByOwner(owner: string): Promise<ClassDocument[]> {
    return this.ClassModel.find({ owner })
      .sort({ created: 1 })
      .lean<ClassDocument[]>()
      .exec();
  }

  async findByMember(user: string): Promise<ClassDocument[]> {
    return this.ClassModel.find({ 'members.user': user })
      .sort({ created: 1 })
      .lean<ClassDocument[]>()
      .exec();
  }

  /** If the teacher has given this activity to a class where the user is. */
  async isStudent(user: string, owner: string, activity: string) {
    return !!(await this.ClassModel.exists({
      owner,
      activities: activity,
      'members.user': user,
    }).exec());
  }

  /** The class of a code, unless it is of who asks for it. */
  async findByCode(code: string): Promise<ClassDocument | null> {
    return this.ClassModel.findOne({ code: { $eq: code } })
      .lean<ClassDocument>()
      .exec();
  }

  /** False when the class is full. Joining twice changes nothing. */
  async addMember(id: string, user: string, max: number): Promise<boolean> {
    const filter = { _id: { $eq: id }, 'members.user': { $ne: user } };
    await this.ClassModel.updateOne(
      { ...filter, [`members.${max - 1}`]: { $exists: false } },
      { $push: { members: { user, joined: new Date() } } },
    ).exec();
    return !(await this.ClassModel.exists(filter));
  }

  async removeMember(id: string, user: string): Promise<void> {
    await this.ClassModel.updateOne(
      { _id: { $eq: id } },
      { $pull: { members: { user } } },
    ).exec();
  }

  async update(
    id: string,
    changes: Partial<
      Pick<ClassDocument, 'name' | 'activities' | 'assignments'> & ClassSettings
    >,
  ): Promise<void> {
    await this.ClassModel.updateOne(
      { _id: { $eq: id } },
      { $set: changes },
    ).exec();
  }

  async delete(id: string): Promise<void> {
    await this.ClassModel.deleteOne({ _id: { $eq: id } }).exec();
  }

  /** Their classes are deleted, and they leave those of other people. */
  async removeUser(user: string): Promise<void> {
    await this.ClassModel.deleteMany({ owner: user }).exec();
    await this.ClassModel.updateMany(
      { 'members.user': user },
      { $pull: { members: { user } } },
    ).exec();
  }
}
