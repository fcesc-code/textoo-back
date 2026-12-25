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
import { SelectTextActivityDto } from '../dtos/select-text-activity.dto';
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

@Controller(`${MODELS.root}/${MODELS.selectText}`)
export class SelectTextActivitiesController {
  constructor(private activityDB: SelectTextActivitiesRepository) {}

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async createSelectTextActivity(
    @Req() req,
    @Res() res,
    @Body() activity: CreateSelectTextInput,
  ): Promise<SelectTextActivityDto> {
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
    @Res() res,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<SelectTextActivityDto> {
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
    @Res() res,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
    @Body() changes: UpdateSelectTextInput,
  ): Promise<SelectTextActivityDto> {
    const data = await this.activityDB.update(activityId, changes);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'SelectTextActivity Successfully Updated',
      activity: data,
    });
  }
}
