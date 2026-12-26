import { Injectable } from '@nestjs/common';
import { Model, Types } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { NewUserDto, UserDto } from '../dtos/users.dtos';
import { CreateUserInput, UpdateUserInput } from '../dtos/user-input.dtos';
import {
  SupportedLanguages,
  UserRoles,
} from './../../shared/interfaces/global.interfaces';
import { DB_USERS_COLLECTION } from '../../shared/constants/collections';
import * as bcrypt from 'bcrypt';

export type PublicUser = Pick<UserDto, '_id' | 'alias' | 'avatar'>;

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(DB_USERS_COLLECTION)
    private UserModel: Model<UserDto>,
  ) {}

  async findAliases(ids: string[]): Promise<PublicUser[]> {
    return this.UserModel.find({ _id: { $in: ids } })
      .select('alias')
      .lean<PublicUser[]>()
      .exec();
  }

  /** Only what is needed to recognise someone, never the emails. */
  async findPublic(ids: string[]): Promise<PublicUser[]> {
    return this.UserModel.find({ _id: { $in: ids } })
      .select('alias avatar')
      .lean<PublicUser[]>()
      .exec();
  }

  async findById(id: string): Promise<UserDto | null> {
    const data = await this.UserModel.findById(id).exec();
    return data;
  }

  async findByEmail(email: string): Promise<UserDto | null> {
    const data = await this.UserModel.findOne({ email }).exec();
    return data;
  }

  async create(user: CreateUserInput): Promise<UserDto> {
    const userWithId: UserDto = this.addId({
      likedActivities: [],
      preferences: { language: SupportedLanguages.CA },
      ...user,
      roles: [UserRoles.learner],
    });
    const hashedUser: UserDto = {
      ...userWithId,
      password: await this.hashPassword(userWithId.password),
    };
    const data = await this.UserModel.create(hashedUser);
    return data;
  }

  addId(user: NewUserDto): UserDto {
    const userWithId: UserDto = {
      ...user,
      _id: new Types.ObjectId(),
    };
    return userWithId;
  }
  /** The activities that somebody has marked. */
  async findFavourites(id: string): Promise<string[]> {
    const user = await this.UserModel.findById(id)
      .select('likedActivities')
      .lean<{ likedActivities?: string[] }>()
      .exec();
    return user?.likedActivities ?? [];
  }

  async setFavourite(
    id: string,
    activity: string,
    favourite: boolean,
  ): Promise<void> {
    const change = { likedActivities: activity };
    await this.UserModel.updateOne(
      { _id: id },
      favourite ? { $addToSet: change } : { $pull: change },
    ).exec();
  }

  /** How many people have marked each one. */
  async countFavourites(activities: string[]): Promise<Map<string, number>> {
    const found = await this.UserModel.aggregate<{
      _id: string;
      people: number;
    }>([
      { $match: { likedActivities: { $in: activities } } },
      { $project: { likedActivities: { $setUnion: '$likedActivities' } } },
      { $unwind: '$likedActivities' },
      { $match: { likedActivities: { $in: activities } } },
      { $group: { _id: '$likedActivities', people: { $sum: 1 } } },
    ]).exec();
    return new Map(found.map(({ _id, people }) => [_id, people]));
  }

  async exists(user: NewUserDto): Promise<boolean> {
    const aliasExists = await this.UserModel.findOne({
      alias: user.alias,
    }).exec();
    return aliasExists ? true : false;
  }

  async delete(id: string): Promise<UserDto | null> {
    const data = await this.UserModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(
    userId: string,
    changes: UpdateUserInput,
  ): Promise<UserDto | null> {
    const values = Object.fromEntries(
      // The favourites have their own address: here they could be old.
      Object.entries(changes).filter(
        ([name, value]) => value != null && name !== 'likedActivities',
      ),
    );
    // The document only accepts the fields of the schema, never operators.
    const user = await this.UserModel.findById(userId).exec();
    if (!user) return null;
    user.set(values);
    const data = await user.save();
    return data;
  }

  /** The sessions of before are not valid any more. */
  async changePassword(userId: string, password: string): Promise<void> {
    await this.UserModel.updateOne(
      { _id: userId },
      {
        $set: { password: await this.hashPassword(password) },
        $inc: { sessionVersion: 1 },
      },
    ).exec();
  }

  async aliasAlreadyExist(user: Partial<UserDto>): Promise<boolean> {
    const exists = await this.UserModel.exists({ alias: user.alias }).exec();
    return exists ? true : false;
  }

  async emailAlreadyExist(user: Partial<UserDto>): Promise<boolean> {
    const exists = await this.UserModel.exists({ email: user.email }).exec();
    const result = exists ? true : false;
    return result;
  }

  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt();
    return await bcrypt.hash(password, salt);
  }
}
