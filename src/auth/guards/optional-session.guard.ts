import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Also for visitors, who have no user. */
@Injectable()
export class OptionalSessionGuard extends AuthGuard('jwt') {
  handleRequest(error: any, user: any) {
    if (error && !(error instanceof UnauthorizedException)) throw error;
    return user || null;
  }
}
