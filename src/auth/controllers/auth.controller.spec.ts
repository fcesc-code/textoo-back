import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from '../services/auth.service';
import { AttemptsService } from '../../shared/attempts/attempts.service';

describe('AuthController', () => {
  const CREDENTIALS = { email: 'user@example.com', password: 'password' };
  const authService = {
    validateUser: jest.fn(),
    generateAccessToken: jest.fn(),
  };
  const attempts = { add: jest.fn(), forgive: jest.fn() };
  const REQUEST: any = { headers: { 'x-forwarded-for': '10.0.0.1, 10.0.0.2' } };
  let controller: AuthController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: AttemptsService, useValue: attempts },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should return the access token when the credentials are valid', async () => {
    const token = { userId: '1', accessToken: 'token' };
    authService.validateUser.mockResolvedValue(true);
    authService.generateAccessToken.mockResolvedValue(token);

    expect(await controller.login(REQUEST, CREDENTIALS)).toBe(token);
    expect(authService.validateUser).toHaveBeenCalledWith(
      CREDENTIALS.email,
      CREDENTIALS.password,
    );
  });

  it('should reject invalid credentials', async () => {
    authService.validateUser.mockResolvedValue(false);

    await expect(controller.login(REQUEST, CREDENTIALS)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(authService.generateAccessToken).not.toHaveBeenCalled();
    expect(attempts.forgive).not.toHaveBeenCalled();
  });

  it('should not check the password after too many attempts', async () => {
    attempts.add.mockRejectedValue(new Error('Too many attempts'));

    await expect(controller.login(REQUEST, CREDENTIALS)).rejects.toThrow();
    expect(authService.validateUser).not.toHaveBeenCalled();
  });

  it('should count by the address that Google adds', async () => {
    authService.validateUser.mockResolvedValue(true);
    await controller.login(REQUEST, CREDENTIALS);
    const counted = JSON.stringify(attempts.add.mock.calls);
    expect(counted).toContain('10.0.0.2');
    expect(counted).not.toContain('10.0.0.1');
  });
});
