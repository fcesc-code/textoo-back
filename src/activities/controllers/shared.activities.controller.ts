import {
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Put,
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
import { withoutSolutions } from '../services/without-solutions';
import { DetailsService } from '../services/details.service';
import { ActivityAuthorGuard } from '../guards/activity-author.guard';
import { UsersRepository } from '../../users/repositories/users.repository';
import { AccessService } from '../services/access.service';
import { SolutionsService } from '../services/solutions.service';
import type { Response } from 'express';
import type { SessionRequest } from '../../auth/interfaces/session.interface';

@Controller(`${MODELS.root}`)
export class SharedActivitiesController {
  constructor(
    private activityDB: SharedActivitiesRepository,
    private access: AccessService,
    private solutions: SolutionsService,
    private details: DetailsService,
    private users: UsersRepository,
  ) {}

  @Get('/all')
  @UseGuards(OptionalSessionGuard)
  async getAll(
    @Req() { user }: SessionRequest,
    @Res() res: Response,
  ): Promise<Response> {
    const data = await this.details.add(
      await this.activityDB.findPlayable(),
      user ? String(user._id) : null,
    );
    return res.status(HttpStatus.OK).json(data);
  }

  /** Like the list of all of them, for everybody, but some are not. */
  @Get('/:activityId')
  @UseGuards(OptionalSessionGuard)
  async getById(
    @Req() { user }: SessionRequest,
    @Res() res: Response,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<Response> {
    const data = await this.activityDB.findById(activityId);
    if (!data) throw new NotFoundException('Activity not found');
    await this.access.check(data, user ? String(user._id) : null);
    const [activity] = await this.details.add(
      [withoutSolutions(data)],
      user ? String(user._id) : null,
    );
    return res.status(HttpStatus.OK).json(activity);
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
    return res.status(HttpStatus.OK).json(data);
  }

  @Get('/byUser/:userId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getByUserId(
    @Req() { user }: SessionRequest,
    @Res() res: Response,
    @Param('userId') userId: string,
  ): Promise<Response> {
    const data = await this.activityDB.findByUserId(
      userId,
      userId === String(user._id),
    );
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: `No activities found for this user`,
      });
    }
    const activities = await this.details.add(data, String(user._id));
    return res.status(HttpStatus.OK).json(activities);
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
    return res.status(HttpStatus.OK).json(data);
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
    return res.status(HttpStatus.OK).json(data);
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
    return res.status(HttpStatus.OK).json(data);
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
    const id = user ? String(user._id) : null;
    await this.access.check(activity, id);
    await this.solutions.check(activity, id);
    return activity;
  }

  /** Takes it out of the archive. */
  @Put('/:activityId/publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async publish(
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<void> {
    await this.activityDB.publishAgain(activityId);
  }

  @Put('/:activityId/favourite')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async addFavourite(
    @Req() { user }: SessionRequest,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<void> {
    const activity = await this.activityDB.findById(activityId);
    if (!activity) throw new NotFoundException('Activity not found');
    const id = String(user._id);
    await this.access.check(activity, id);
    await this.users.setFavourite(id, activityId, true);
  }

  @Delete('/:activityId/favourite')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async removeFavourite(
    @Req() { user }: SessionRequest,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<void> {
    await this.users.setFavourite(String(user._id), activityId, false);
  }
}
