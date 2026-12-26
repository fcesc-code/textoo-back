import { Injectable } from '@nestjs/common';
import { UsersRepository } from '../../users/repositories/users.repository';

/** Says who wrote the activities with the alias that everybody can see. */
@Injectable()
export class AuthorsService {
  constructor(private users: UsersRepository) {}

  /** Without a name when the account was deleted. */
  async addNames<T extends { author?: string }>(
    activities: T[],
  ): Promise<(T & { authorName?: string })[]> {
    const ids = new Set(activities.flatMap(({ author }) => author ?? []));
    // Some old activities have something else instead of an id.
    const valid = [...ids].filter((id) => /^[0-9a-f]{24}$/i.test(id));
    const users = await this.users.findAliases(valid);
    const names = new Map(users.map(({ _id, alias }) => [String(_id), alias]));
    return activities.map((activity) => {
      const authorName = names.get(String(activity.author));
      return authorName ? { ...activity, authorName } : activity;
    });
  }
}
