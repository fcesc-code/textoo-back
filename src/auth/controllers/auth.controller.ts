import {
  Body,
  Controller,
  // HttpStatus,
  Post,
  Req,
  // Res,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from '../services/auth.service';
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
}
