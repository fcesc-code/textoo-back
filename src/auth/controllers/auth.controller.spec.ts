import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from '../services/auth.service';

describe('AuthController', () => {
  const CREDENTIALS = { email: 'user@example.com', password: 'password' };
  const authService = {
    validateUser: jest.fn(),
    generateAccessToken: jest.fn(),
  };
  let controller: AuthController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should return the access token when the credentials are valid', async () => {
    const token = { userId: '1', accessToken: 'token' };
    authService.validateUser.mockResolvedValue(true);
    authService.generateAccessToken.mockResolvedValue(token);

    expect(await controller.login(CREDENTIALS)).toBe(token);
    expect(authService.validateUser).toHaveBeenCalledWith(
      CREDENTIALS.email,
      CREDENTIALS.password,
    );
  });

  it('should reject invalid credentials', async () => {
    authService.validateUser.mockResolvedValue(false);

    await expect(controller.login(CREDENTIALS)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(authService.generateAccessToken).not.toHaveBeenCalled();
  });
});
