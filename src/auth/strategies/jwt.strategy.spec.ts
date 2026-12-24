import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const usersRepository = { findById: jest.fn() };
  const strategy = new JwtStrategy(usersRepository as any);

  it('should return the user of the token', async () => {
    const user = { _id: '1' };
    usersRepository.findById.mockResolvedValue(user);

    expect(await strategy.validate({ _id: '1' })).toBe(user);
  });

  it('should reject the token of a user that does not exist', async () => {
    usersRepository.findById.mockResolvedValue(null);

    await expect(strategy.validate({ _id: '1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
