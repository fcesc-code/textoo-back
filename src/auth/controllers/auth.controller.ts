import {
  Body,
  BadRequestException,
  Controller,
  ForbiddenException,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from '../services/auth.service';
import { ChangePasswordDto } from '../dtos/change-password.dto';
import { LoginDto } from '../dtos/login.dto';
import { AttemptsService } from '../../shared/attempts/attempts.service';
import { clientAddress } from '../../shared/attempts/client-address';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private attempts: AttemptsService,
  ) {}

  @Post()
  async login(
    @Req() req,
    @Body() loginDTO: LoginDto,
  ): Promise<{ userId: string; accessToken: string }> {
    const { email, password } = loginDTO;
    const address = clientAddress(req);
    // A whole class may share the same address.
    const limits = [
      { of: ['login', email, address], max: 10, minutes: 15 },
      { of: ['login', email], max: 50, minutes: 15 },
      { of: ['login', address], max: 100, minutes: 15 },
    ];
    await this.attempts.add(limits);
    const valid = await this.authService.validateUser(email, password);
    if (!valid) {
      throw new UnauthorizedException();
    }
    await this.attempts.forgive(limits);
    return await this.authService.generateAccessToken(email);
  }

  /** Closes all the sessions, and answers with a new one. */
  @Put('/password')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async changePassword(
    @Req() { user },
    @Body() { currentPassword, password }: ChangePasswordDto,
  ): Promise<{ userId: string; accessToken: string }> {
    const limits = [
      { of: ['password', String(user._id)], max: 10, minutes: 15 },
    ];
    await this.attempts.add(limits);
    // Not a 401: the session is right.
    if (!(await this.authService.validateUser(user.email, currentPassword))) {
      throw new ForbiddenException('The current password is not correct');
    }
    await this.attempts.forgive(limits);
    if (password === currentPassword) {
      throw new BadRequestException('The new password is the current one');
    }
    return this.authService.changePassword(user, password);
  }
}
