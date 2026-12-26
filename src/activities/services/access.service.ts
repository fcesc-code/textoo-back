import { Injectable, NotFoundException } from '@nestjs/common';
import { ClassesRepository } from '../../classes/classes.repository';
import { PlayersRepository } from '../../games/players.repository';
import { Visibility } from '../dtos/activity.interfaces';

interface Owned {
  _id?: unknown;
  author?: string;
  visibility?: Visibility;
}

/** If somebody can use it for their own classes and games. */
export function canTeach(
  { author, visibility }: Owned,
  user: string | null,
): boolean {
  return (
    visibility !== Visibility.CLASSES || (!!user && user === String(author))
  );
}

/** Some activities are only for the classes and the games of their author. */
@Injectable()
export class AccessService {
  constructor(
    private classes: ClassesRepository,
    private players: PlayersRepository,
  ) {}

  /** The same answer as for the activities that do not exist. */
  async check(activity: Owned, user: string | null): Promise<void> {
    if (canTeach(activity, user)) return;
    const id = String(activity._id);
    const invited =
      !!user &&
      ((await this.classes.isStudent(user, String(activity.author), id)) ||
        (await this.players.hasStarted(id, user)));
    if (!invited) throw new NotFoundException('Activity not found');
  }
}
