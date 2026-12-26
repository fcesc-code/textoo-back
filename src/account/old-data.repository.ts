import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import {
  DB_GROUPS_COLLECTION,
  DB_RECORDS_COLLECTION,
} from '../shared/constants/collections';

/** What the first versions kept: a group or a record, with texts as ids. */
interface OldDocument {
  _id: string;
  owner?: string;
  users?: string[];
}

/**
 * The first versions had groups and records, before the classes and the
 * results. Nothing uses them any more, but who leaves has to leave them too.
 */
@Injectable()
export class OldDataRepository {
  constructor(
    @InjectConnection(DB_GROUPS_COLLECTION) private groupsDB: Connection,
    @InjectConnection(DB_RECORDS_COLLECTION) private recordsDB: Connection,
  ) {}

  /** The groups stay for the other people in them. */
  async removeUser(user: string): Promise<void> {
    const groups = this.groupsDB.collection<OldDocument>('groups');
    await groups.updateMany({ users: user }, { $pull: { users: user } });
    await groups.updateMany({ owner: user }, { $unset: { owner: 1 } });
    const records = this.recordsDB.collection<OldDocument>('records');
    await records.deleteOne({ _id: user });
  }
}
