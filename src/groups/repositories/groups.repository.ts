import { Injectable } from '@nestjs/common';
import { Model, Types } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { GroupDto } from '../dtos/groups.dtos';
import { CreateGroupInput, UpdateGroupInput } from '../dtos/group-input.dtos';
import { DB_GROUPS_COLLECTION } from '../../shared/constants/collections';

@Injectable()
export class GroupsRepository {
  constructor(
    @InjectModel(DB_GROUPS_COLLECTION, DB_GROUPS_COLLECTION)
    private GroupModel: Model<GroupDto>,
  ) {}

  async findAll(): Promise<GroupDto[]> {
    const data = await this.GroupModel.find().exec();
    return data;
  }

  async findById(id: string): Promise<GroupDto | null> {
    const data = await this.GroupModel.findById(id).exec();
    return data;
  }

  async create(group: CreateGroupInput, owner: string): Promise<GroupDto> {
    const data = await this.GroupModel.create({
      ...group,
      owner,
      _id: new Types.ObjectId(),
    });
    return data;
  }

  async exists(group: CreateGroupInput): Promise<boolean> {
    const aliasExists = await this.GroupModel.findOne({
      alias: group.alias,
    }).exec();
    return aliasExists ? true : false;
  }

  async delete(id: string): Promise<GroupDto | null> {
    const data = await this.GroupModel.findByIdAndDelete(id).exec();
    return data;
  }

  async update(
    groupId: string,
    changes: UpdateGroupInput,
  ): Promise<GroupDto | null> {
    // The document only accepts the fields of the schema, never operators.
    const document = await this.GroupModel.findById(groupId).exec();
    if (!document) return null;
    document.set(changes);
    return await document.save();
  }

  /** The groups stay for the other people in them. */
  async removeUser(userId: string): Promise<void> {
    await this.GroupModel.updateMany(
      { users: userId },
      { $pull: { users: userId } },
    ).exec();
    await this.GroupModel.updateMany(
      { owner: userId },
      { $unset: { owner: 1 } },
    ).exec();
  }

  async aliasAlreadyExist(group: Partial<GroupDto>): Promise<boolean> {
    const exists = await this.GroupModel.exists({ alias: group.alias }).exec();
    return exists ? true : false;
  }
}
