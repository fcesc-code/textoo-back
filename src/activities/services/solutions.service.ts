import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PlayersRepository } from '../../games/players.repository';

/** The players of a game can not see the solutions until the end. */
@Injectable()
export class SolutionsService {
  constructor(private players: PlayersRepository) {}

  /** Without a user, it is a visitor. */
  async check(
    activity: { _id?: unknown; author?: string },
    user: string | null,
  ): Promise<void> {
    if (user && user === String(activity.author)) return;
    const id = String(activity._id);
    if (user && (await this.players.isPlaying(id, user))) {
      throw new ConflictException('You are in a game with this activity');
    }
    // It could be one of the players.
    if (!user && (await this.players.isPlaying(id))) {
      throw new ForbiddenException('There is a game with this activity');
    }
  }
}
