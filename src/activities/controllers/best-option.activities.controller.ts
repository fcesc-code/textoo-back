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
import { BestOptionActivityDto } from '../dtos/best-option.activity.dto';
import {
  CreateBestOptionInput,
  UpdateBestOptionInput,
} from '../dtos/activity-input.dtos';
import { ActivityAuthorGuard } from '../guards/activity-author.guard';
import { BestOptionActivitiesRepository } from '../repositories/best-option.activities.repository';
import { MODELS } from '../models/activities.models';
import { ValidActivityIdPipe } from '../pipes/valid-id-activity.pipe';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';

@Controller(`${MODELS.root}/${MODELS.bestOption}`)
export class BestOptionActivitiesController {
  constructor(private activityDB: BestOptionActivitiesRepository) {}

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async createBestOptionActivity(
    @Req() req,
    @Res() res,
    @Body() activity: CreateBestOptionInput,
  ): Promise<BestOptionActivityDto> {
    const data = await this.activityDB.create({
      ...activity,
      author: String(req.user._id),
    });
    return res.status(HttpStatus.CREATED).json({
      message: 'BestOptionActivity Successfully Created',
      activity: data,
    });
  }

  @Delete('/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async deleteBestOptionActivity(
    @Res() res,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
  ): Promise<BestOptionActivityDto> {
    const data = await this.activityDB.delete(activityId);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'BestOptionActivity Successfully Deleted',
      activity: data,
    });
  }

  @Put('/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), ActivityAuthorGuard)
  async updateBestOptionActivity(
    @Res() res,
    @Param('activityId', ValidActivityIdPipe) activityId: string,
    @Body() changes: UpdateBestOptionInput,
  ): Promise<BestOptionActivityDto> {
    const data = await this.activityDB.update(activityId, changes);
    if (!data) throw new NotFoundException('Activity not found');
    return res.status(HttpStatus.OK).json({
      message: 'BestOptionActivity Successfully Updated',
      activity: data,
    });
  }
}
