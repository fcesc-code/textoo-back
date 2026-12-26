import {
  Controller,
  HttpStatus,
  Body,
  Delete,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  CreateSelectTextInput,
  UpdateSelectTextInput,
} from '../dtos/activity-input.dtos';
import { ActivityAuthorGuard } from '../guards/activity-author.guard';
import { SelectTextActivitiesRepository } from '../repositories/select-text.activities.repository';
import { MODELS } from '../models/activities.models';
import { ValidActivityIdPipe } from '../pipes/valid-id-activity.pipe';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import type { SessionRequest } from '../../auth/interfaces/session.interface';

@Controller(`${MODELS.root}/${MODELS.selectText}`)
export class SelectTextActivitiesController {
  constructor(private activityDB: SelectTextActivitiesRepository) {}

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async createSelectTextActivity(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Body() activity: CreateSelectTextInput,
  ): Promise<Response> {
    const data = await this.activityDB.create({
      ...activity,
      author: String(req.user._id),
    });
    return res.status(HttpStatus.CREATED).json({
      message: 'SelectTextActivity Successfully Created',
      activity: data,
    });
  }

  @Delete('/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async deleteSelectTextActivity(
    @Res() res: Response,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<Response> {
    const data = await this.activityDB.delete(activityId);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'SelectTextActivity Successfully Deleted',
      activity: data,
    });
  }

  @Put('/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async updateSelectTextActivity(
    @Res() res: Response,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
    @Body() changes: UpdateSelectTextInput,
  ): Promise<Response> {
    const data = await this.activityDB.update(activityId, changes);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'SelectTextActivity Successfully Updated',
      activity: data,
    });
  }
}
