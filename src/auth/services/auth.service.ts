import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { UsersRepository } from '../../users/repositories/users.repository';
import { UserDto } from '../../users/dtos/users.dtos';
import { AttemptsService } from '../../shared/attempts/attempts.service';
import { JWTPayload } from '../interfaces/auth.interfaces';

@Injectable()
export class AuthService {
  constructor(
    private usersDB: UsersRepository,
    private jwtService: JwtService,
    private attempts: AttemptsService,
  ) {}

  async validateUser(
    emailInput: string,
    passwordInput: string,
  ): Promise<boolean> {
    const user = await this.usersDB.findByEmail(emailInput);
    if (user) return await this.validatePassword(passwordInput, user.password);
    return false;
  }

  async generateAccessToken(email: string) {
    const user = await this.usersDB.findByEmail(email);
    // Deleted since its password was checked.
    if (!user) throw new UnauthorizedException();
    const payload: JWTPayload = {
      _id: user._id.toString(),
      sessionVersion: user.sessionVersion ?? 0,
    };
    const accessToken: string = this.jwtService.sign(payload);
    return {
      userId: user._id.toString(),
      accessToken: accessToken,
    };
  }

  /** Before what cannot be done with the session alone. */
  async checkCurrentPassword(
    { _id, email }: UserDto,
    password: string,
  ): Promise<void> {
    const limits = [{ of: ['password', String(_id)], max: 10, minutes: 15 }];
    await this.attempts.add(limits);
    // Not a 401: the session is right.
    if (!(await this.validateUser(email, password))) {
      throw new ForbiddenException('The current password is not correct');
    }
    await this.attempts.forgive(limits);
  }

  async changePassword({ _id, email }: UserDto, password: string) {
    await this.usersDB.changePassword(String(_id), password);
    return this.generateAccessToken(email);
  }

  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt();
    return await bcrypt.hash(password, salt);
  }

  async validatePassword(
    passwordInput: string,
    passwordDB: string,
  ): Promise<boolean> {
    return bcrypt.compareSync(passwordInput, passwordDB);
  }
}
