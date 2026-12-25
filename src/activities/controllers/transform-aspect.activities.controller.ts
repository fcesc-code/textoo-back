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
import { TransformAspectActivityDto } from '../dtos/transform-aspect.activity.dto';
import {
  CreateTransformAspectInput,
  UpdateTransformAspectInput,
} from '../dtos/activity-input.dtos';
import { ActivityAuthorGuard } from '../guards/activity-author.guard';
import { TransformAspectActivitiesRepository } from '../repositories/transform-aspect.activities.repository';
import { MODELS } from '../models/activities.models';
import { ValidActivityIdPipe } from '../pipes/valid-id-activity.pipe';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';

@Controller(`${MODELS.root}/${MODELS.transformAspect}`)
export class TransformAspectActivitiesController {
  constructor(private activityDB: TransformAspectActivitiesRepository) {}

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async createTransformAspectActivity(
    @Req() req,
    @Res() res,
    @Body() activity: CreateTransformAspectInput,
  ): Promise<TransformAspectActivityDto> {
    const data = await this.activityDB.create({
      ...activity,
      author: String(req.user._id),
    });
    return res.status(HttpStatus.CREATED).json({
      message: 'TransformAspectActivity Successfully Created',
      activity: data,
    });
  }

  @Delete('/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async deleteTransformAspectActivity(
    @Res() res,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<TransformAspectActivityDto> {
    const data = await this.activityDB.delete(activityId);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'TransformAspectActivity Successfully Deleted',
      activity: data,
    });
  }

  @Put('/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async updateTransformAspectActivity(
    @Res() res,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
    @Body() changes: UpdateTransformAspectInput,
  ): Promise<TransformAspectActivityDto> {
    const data = await this.activityDB.update(activityId, changes);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'TransformAspectActivity Successfully Updated',
      activity: data,
    });
  }
}
