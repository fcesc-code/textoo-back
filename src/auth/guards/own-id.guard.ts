import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  mixin,
  Type,
} from '@nestjs/common';

/** Lets the users reach only what has their own id. Goes after the session. */
export function OwnIdGuard(param: string): Type<CanActivate> {
  class OwnId implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const { user, params } = context.switchToHttp().getRequest();
      if (String(user._id) !== params[param]) throw new ForbiddenException();
      return true;
    }
  }
  return mixin(OwnId);
}
