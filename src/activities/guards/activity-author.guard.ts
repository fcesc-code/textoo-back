import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { SharedActivitiesRepository } from '../repositories/shared.activities.repository';

/** Only the author can change an activity. Goes after the session. */
@Injectable()
export class ActivityAuthorGuard implements CanActivate {
  constructor(private activitiesDB: SharedActivitiesRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user, params } = context.switchToHttp().getRequest();
    const activity = await this.activitiesDB.findById(params.activityId);
    // The controller answers 404 when the activity does not exist.
    if (activity && activity.author !== String(user._id)) {
      throw new ForbiddenException();
    }
    return true;
  }
}
