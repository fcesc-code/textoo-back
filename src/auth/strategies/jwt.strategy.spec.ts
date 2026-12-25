import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const usersRepository = { findById: jest.fn() };
  const strategy = new JwtStrategy(usersRepository as any);

  it('should return the user of the token', async () => {
    const user = { _id: '1' };
    usersRepository.findById.mockResolvedValue(user);

    expect(await strategy.validate({ _id: '1', sessionVersion: 0 })).toBe(user);
  });

  it('should reject a session from before the password changed', async () => {
    usersRepository.findById.mockResolvedValue({ _id: '1', sessionVersion: 1 });

    await expect(
      strategy.validate({ _id: '1', sessionVersion: 0 }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should reject the sessions that never expired', async () => {
    usersRepository.findById.mockResolvedValue({ _id: '1', sessionVersion: 0 });

    await expect(strategy.validate({ _id: '1' } as any)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should reject the token of a user that does not exist', async () => {
    usersRepository.findById.mockResolvedValue(null);

    await expect(
      strategy.validate({ _id: '1', sessionVersion: 0 }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
