import {
  Controller,
  HttpStatus,
  Body,
  Delete,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { TransformAspectActivityDto } from '../dtos/transform-aspect.activity.dto';
import {
  CreateQuestionsActivityInput,
  UpdateQuestionsActivityInput,
} from '../dtos/activity-input.dtos';
import { ActivityAuthorGuard } from '../guards/activity-author.guard';
import { TransformAspectActivitiesRepository } from '../repositories/transform-aspect.activities.repository';
import { SharedActivitiesRepository } from '../repositories/shared.activities.repository';
import { MODELS } from '../models/activities.models';
import { ValidActivityIdPipe } from '../pipes/valid-id-activity.pipe';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';

@Controller(`${MODELS.root}/${MODELS.selectText}`)
export class TransformAspectActivitiesController {
  constructor(
    private activityDB: TransformAspectActivitiesRepository,
    private sharedActivitiesDB: SharedActivitiesRepository,
  ) {}

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async createTransformAspectActivity(
    @Req() req,
    @Res() res,
    @Body() activity: CreateQuestionsActivityInput,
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
    const idExists = await this.sharedActivitiesDB.findById(activityId);
    if (!idExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'TransformAspectActivity does not exist',
      });
    }
    const data = await this.activityDB.delete(activityId);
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
    @Body() changes: UpdateQuestionsActivityInput,
  ): Promise<TransformAspectActivityDto> {
    const activityExists = await this.sharedActivitiesDB.findById(activityId);
    if (!activityExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'TransformAspectActivity does not exist',
      });
    }
    const data = await this.activityDB.update(activityId, changes);
    return res.status(HttpStatus.OK).json({
      message: 'TransformAspectActivity Successfully Updated',
      activity: data,
    });
  }
}
