import { HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersRepository } from '../repositories/users.repository';
import { AttemptsService } from '../../shared/attempts/attempts.service';

const mockResponse = (): any => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn((body: unknown) => body),
});

describe('UsersController', () => {
  const USERS = [{ alias: 'Mr.Robot' }, { alias: 'Darleene' }];
  const usersRepository = {
    findAll: jest.fn(),
    findById: jest.fn(),
    update: jest.fn(),
  };
  let controller: UsersController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersRepository, useValue: usersRepository },
        { provide: AttemptsService, useValue: { add: jest.fn() } },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should return all the users', async () => {
    const res = mockResponse();
    usersRepository.findAll.mockResolvedValue(USERS);

    expect(await controller.getAll(res)).toBe(USERS);
    expect(res.status).toHaveBeenCalledWith(HttpStatus.OK);
  });

  it('should not update a user that does not exist', async () => {
    const res = mockResponse();
    usersRepository.findById.mockResolvedValue(null);

    await controller.updateUser(res, '1', { alias: 'Elliot' });

    expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(usersRepository.update).not.toHaveBeenCalled();
  });
});
