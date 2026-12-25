import { HttpStatus } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BestOptionActivitiesController } from './best-option.activities.controller';
import { BestOptionActivitiesRepository } from '../repositories/best-option.activities.repository';
import { SharedActivitiesRepository } from '../repositories/shared.activities.repository';

const mockResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn((body) => body),
});

describe('BestOptionActivitiesController', () => {
  const activities = { create: jest.fn(), delete: jest.fn() };
  const sharedActivities = { findById: jest.fn() };
  let controller: BestOptionActivitiesController;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BestOptionActivitiesController],
      providers: [
        { provide: BestOptionActivitiesRepository, useValue: activities },
        { provide: SharedActivitiesRepository, useValue: sharedActivities },
      ],
    }).compile();

    controller = module.get<BestOptionActivitiesController>(
      BestOptionActivitiesController,
    );
  });

  it('should create an activity', async () => {
    const res = mockResponse();
    const activity = { title: 'title' } as any;
    activities.create.mockResolvedValue(activity);

    const result: any = await controller.createBestOptionActivity(
      { user: { _id: '1' } },
      res,
      { ...activity, author: 'someone else' },
    );

    expect(res.status).toHaveBeenCalledWith(HttpStatus.CREATED);
    expect(result.activity).toBe(activity);
    expect(activities.create).toHaveBeenCalledWith({
      ...activity,
      author: '1',
    });
  });

  it('should not delete an activity that does not exist', async () => {
    const res = mockResponse();
    sharedActivities.findById.mockResolvedValue(null);

    await controller.deleteBestOptionActivity(res, '1');

    expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(activities.delete).not.toHaveBeenCalled();
  });
});
