import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Req,
  Res,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ActivityDto } from '../dtos/activities.dto';
import { SharedActivitiesRepository } from '../repositories/shared.activities.repository';
import { MODELS } from '../models/activities.models';
import { ValidActivityIdPipe } from '../pipes/valid-id-activity.pipe';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { OptionalSessionGuard } from '../../auth/guards/optional-session.guard';
import { isComplete, withoutSolutions } from '../services/without-solutions';
import { SolutionsService } from '../services/solutions.service';
import type { Response } from 'express';
import type { SessionRequest } from '../../auth/interfaces/session.interface';

@Controller(`${MODELS.root}`)
export class SharedActivitiesController {
  constructor(
    private activityDB: SharedActivitiesRepository,
    private solutions: SolutionsService,
  ) {}

  @Get('/all')
  async getAll(@Res() res: Response): Promise<Response> {
    const data = await this.activityDB.findAll();
    return res
      .status(HttpStatus.OK)
      .json(data.map(withoutSolutions).filter(isComplete));
  }

  /** Like the list of all of them, for everybody. */
  @Get('/:activityId')
  async getById(
    @Res() res: Response,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<Response> {
    const data = await this.activityDB.findById(activityId);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json(withoutSolutions(data));
  }

  @Get('/byType/:type')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getByType(
    @Res() res: Response,
    @Param('type') type: string,
  ): Promise<Response> {
    const data = await this.activityDB.findByType(type);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: `No activities found for the ${type} type`,
      });
    }
    return res.status(HttpStatus.OK).json(data.map(withoutSolutions));
  }

  @Get('/byUser/:userId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getByUserId(
    @Res() res: Response,
    @Param('userId') userId: string,
  ): Promise<Response> {
    const data = await this.activityDB.findByUserId(userId);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: `No activities found for this user`,
      });
    }
    return res.status(HttpStatus.OK).json(data.map(withoutSolutions));
  }

  @Get('/byKeyword/:keyword')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getByKeyword(
    @Res() res: Response,
    @Param('keyword') keyword: string,
  ): Promise<Response> {
    const data = await this.activityDB.findByKeyword(keyword);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: `No activities found for the ${keyword} keyword`,
      });
    }
    return res.status(HttpStatus.OK).json(data.map(withoutSolutions));
  }

  @Get('/byLanguage/:language')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getByLanguage(
    @Res() res: Response,
    @Param('language') language: string,
  ): Promise<Response> {
    const data = await this.activityDB.findByLanguage(language);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: `No activities found for the ${language} language`,
      });
    }
    return res.status(HttpStatus.OK).json(data.map(withoutSolutions));
  }

  @Get('/byTitle/:title')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getByTitle(
    @Res() res: Response,
    @Param('title') title: string,
  ): Promise<Response> {
    const data = await this.activityDB.findByTitle(title);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: `No activities found with title: ${title}`,
      });
    }
    return res.status(HttpStatus.OK).json(data.map(withoutSolutions));
  }

  /** The whole activity: to correct what was answered, or to edit it. */
  @Get('/:activityId/solutions')
  @UseGuards(OptionalSessionGuard)
  async getSolutions(
    @Req() { user }: SessionRequest,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<ActivityDto> {
    const activity: any = await this.activityDB.findById(activityId);
    if (!activity) throw new NotFoundException('Activity not found');
    await this.solutions.check(activity, user ? String(user._id) : null);
    return activity;
  }
}
