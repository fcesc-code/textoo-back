import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { SECRET } from './signature';
import { AttemptsModule } from './../shared/attempts/attempts.module';
import { UsersModule } from './../users/users.module';

@Module({
  imports: [
    PassportModule,
    UsersModule,
    AttemptsModule,
    JwtModule.register({
      secret: SECRET,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
