import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { GroupsRepository } from '../repositories/groups.repository';

/** Only who created a group can change it. Goes after the session. */
@Injectable()
export class GroupOwnerGuard implements CanActivate {
  constructor(private groupsDB: GroupsRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user, params } = context.switchToHttp().getRequest();
    const group = await this.groupsDB.findById(params.groupId);
    if (group?.owner !== String(user._id)) throw new ForbiddenException();
    return true;
  }
}
