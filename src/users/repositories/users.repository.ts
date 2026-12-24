import { Injectable } from '@nestjs/common';
import { Model, Types } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { NewUserDto, UserDto } from '../dtos/users.dtos';
import { DB_USERS_COLLECTION } from './../../keys/BBDD.KEYS';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(DB_USERS_COLLECTION, DB_USERS_COLLECTION)
    private UserModel: Model<UserDto>,
  ) {}

  async findAll(): Promise<UserDto[]> {
    const data = await this.UserModel.find().exec();
    return data;
  }

  async findById(id: string): Promise<UserDto> {
    const data = await this.UserModel.findById(id).exec();
    return data;
  }

  async findByEmail(email: string): Promise<UserDto> {
    const data = await this.UserModel.findOne({ email }).exec();
    return data;
  }

  async create(user: NewUserDto): Promise<UserDto> {
    const userWithId: UserDto = this.addId(user);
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
  async exists(user: NewUserDto): Promise<boolean> {
    const aliasExists = await this.UserModel.findOne({
      alias: user.alias,
    }).exec();
    return aliasExists ? true : false;
  }

  async delete(id: string): Promise<UserDto> {
    const data = await this.UserModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(userId: string, changes: Partial<UserDto>): Promise<UserDto> {
    // The profile form sends an empty password when it does not change.
    const { password, ...values } = changes;
    if (password) {
      values['password'] = await this.hashPassword(String(password));
    }
    // With $set, the operators that the request may contain are not executed.
    const data = await this.UserModel.findOneAndUpdate(
      { _id: { $eq: String(userId) } },
      { $set: values },
      { returnDocument: 'after' },
    ).exec();
    return data;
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
