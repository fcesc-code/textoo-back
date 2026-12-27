import { Injectable } from '@nestjs/common';
import { ResultsRepository } from '../../results/results.repository';
import { UsersRepository } from '../../users/repositories/users.repository';
import { isArchived } from './archive';

interface Listed {
  _id?: unknown;
  author?: string;
  plays?: number;
  lastUse?: Date;
}

export interface Details {
  /** Without a name when the account was deleted. */
  authorName?: string;
  plays: number;
  /** How many people have it among their favourites. */
  favourites: number;
  /** If who asks for it does. */
  favourite: boolean;
  archived: boolean;
}

/** What is known of the activities besides what their authors write. */
@Injectable()
export class DetailsService {
  constructor(
    private users: UsersRepository,
    private results: ResultsRepository,
  ) {}

  async add<T extends Listed>(
    activities: T[],
    user: string | null = null,
  ): Promise<(T & Details)[]> {
    const ids = activities.map(({ _id }) => String(_id));
    // Those of before do not have the number until somebody plays them.
    const uncounted = activities
      .filter(({ plays }) => plays == null)
      .map(({ _id }) => String(_id));
    const [names, plays, liked, mine] = await Promise.all([
      this.names(activities),
      this.results.countByActivity(uncounted),
      this.users.countFavourites(ids),
      user ? this.users.findFavourites(user) : ([] as string[]),
    ]);
    return activities.map((activity) => {
      const id = String(activity._id);
      const authorName = names.get(String(activity.author));
      return {
        ...activity,
        ...(authorName ? { authorName } : {}),
        plays: activity.plays ?? plays.get(id) ?? 0,
        favourites: liked.get(id) ?? 0,
        favourite: mine.includes(id),
        archived: isArchived(activity),
      };
    });
  }

  private async names(activities: Listed[]): Promise<Map<string, string>> {
    const ids = new Set(activities.flatMap(({ author }) => author ?? []));
    // Some old activities have something else instead of an id.
    const valid = [...ids].filter((id) => /^[0-9a-f]{24}$/i.test(id));
    const users = await this.users.findAliases(valid);
    return new Map(users.map(({ _id, alias }) => [String(_id), alias]));
  }
}
