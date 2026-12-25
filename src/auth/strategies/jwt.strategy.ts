import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserDto } from '../../users/dtos/users.dtos';
import { UsersRepository } from '../../users/repositories/users.repository';
import { JWTPayload } from '../interfaces/auth.interfaces';
import { SECRET } from '../signature';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private usersDB: UsersRepository) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: SECRET,
    });
  }

  async validate(payload: JWTPayload): Promise<UserDto> {
    const user = await this.usersDB.findById(payload._id);
    if (!user || payload.sessionVersion !== (user.sessionVersion ?? 0)) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
