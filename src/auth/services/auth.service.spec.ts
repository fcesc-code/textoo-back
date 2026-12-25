import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { AttemptsService } from '../../shared/attempts/attempts.service';
import { UsersRepository } from '../../users/repositories/users.repository';

describe('AuthService', () => {
  const EMAIL = 'user@example.com';
  const usersRepository = { findByEmail: jest.fn() };
  let service: AuthService;
  let jwtService: JwtService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'unit-tests-only' })],
      providers: [
        AuthService,
        { provide: UsersRepository, useValue: usersRepository },
        { provide: AttemptsService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('should accept only the right password', async () => {
    const password = await service.hashPassword('right');
    usersRepository.findByEmail.mockResolvedValue({ password });

    expect(await service.validateUser(EMAIL, 'right')).toBe(true);
    expect(await service.validateUser(EMAIL, 'wrong')).toBe(false);
  });

  it('should not validate an unknown user', async () => {
    usersRepository.findByEmail.mockResolvedValue(null);

    expect(await service.validateUser(EMAIL, 'right')).toBeFalsy();
  });

  it('should sign a token with the user id', async () => {
    const _id = new Types.ObjectId();
    usersRepository.findByEmail.mockResolvedValue({ _id });

    const result = await service.generateAccessToken(EMAIL);

    expect(result.userId).toEqual(_id.toString());
    expect(jwtService.verify(result.accessToken)._id).toBe(_id.toString());
  });
});
