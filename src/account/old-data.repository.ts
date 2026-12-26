import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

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
  constructor(@InjectConnection() private db: Connection) {}

  /** The groups stay for the other people in them. */
  async removeUser(user: string): Promise<void> {
    const groups = this.db.collection<OldDocument>('groups');
    await groups.updateMany({ users: user }, { $pull: { users: user } });
    await groups.updateMany({ owner: user }, { $unset: { owner: 1 } });
    const records = this.db.collection<OldDocument>('records');
    await records.deleteOne({ _id: user });
  }
}
