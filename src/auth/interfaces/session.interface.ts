import type { Request } from 'express';
import type { UserDto } from '../../users/dtos/users.dtos';

/** A request with a session: the guard has put who makes it. */
export type SessionRequest = Request & { user: UserDto };
