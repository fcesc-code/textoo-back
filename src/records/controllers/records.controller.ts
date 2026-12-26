import {
  Controller,
  Body,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { DB_RECORDS_COLLECTION } from '../../shared/constants/collections';
import { RecordInput } from '../dtos/record-input.dto';
import { RecordsRepository } from '../repositories/records.repository';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { OwnIdGuard } from '../../auth/guards/own-id.guard';
import type { Response } from 'express';
import type { SessionRequest } from '../../auth/interfaces/session.interface';

/** The record of a user has the same id as the user. */
@Controller(DB_RECORDS_COLLECTION)
export class RecordsController {
  constructor(private recordDB: RecordsRepository) {}

  @Get('/:recordId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('recordId'))
  async getRecord(
    @Res() res: Response,
    @Param('recordId') recordId: string,
  ): Promise<Response> {
    const data = await this.recordDB.findById(recordId);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: 'Record Not Found',
      });
    }
    return res.status(HttpStatus.OK).json(data);
  }

  @Get('/:recordId/:activityId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('recordId'))
  async getRecordsOfActivity(
    @Res() res: Response,
    @Param('recordId') recordId: string,
    @Param('activityId') activityId: string,
  ): Promise<Response> {
    const data = await this.recordDB.findByActivityAndUser(
      recordId,
      activityId,
    );
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: 'Record Not Found',
      });
    }
    return res.status(HttpStatus.OK).json(data);
  }

  @Get('/:recordId/:language')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('recordId'))
  async getRecordsOfLanguage(
    @Res() res: Response,
    @Param('recordId') recordId: string,
    @Param('language') language: string,
  ): Promise<Response> {
    const data = await this.recordDB.findByActivityAndUser(recordId, language);
    if (!data) {
      return res.status(HttpStatus.NOT_FOUND).json({
        message: 'Record Not Found',
      });
    }
    return res.status(HttpStatus.OK).json(data);
  }

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async createRecord(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Body() record: RecordInput,
  ): Promise<Response> {
    const recordExists = await this.recordDB.findById(String(req.user._id));
    if (recordExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'Record already exists',
      });
    }
    const data = await this.recordDB.create({
      ...record,
      _id: req.user._id,
    });
    return res.status(HttpStatus.CREATED).json({
      message: 'Record Successfully Created',
      record: data,
    });
  }

  @Delete('/:recordId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('recordId'))
  async deleteRecord(
    @Res() res: Response,
    @Param('recordId') recordId: string,
  ): Promise<Response> {
    const idExists = await this.recordDB.findById(recordId);
    if (!idExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'Record does not exist',
      });
    }
    const data = await this.recordDB.delete(recordId);
    return res.status(HttpStatus.OK).json({
      message: 'Record Successfully Deleted',
      record: data,
    });
  }

  @Put('/:recordId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('recordId'))
  async updateRecord(
    @Res() res: Response,
    @Param('recordId') recordId: string,
    @Body() changes: RecordInput,
  ): Promise<Response> {
    const recordExists = await this.recordDB.findById(recordId);
    if (!recordExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'Record does not exist',
      });
    }
    const data = await this.recordDB.update(recordId, changes);
    return res.status(HttpStatus.OK).json({
      message: 'Record Successfully Updated',
      record: data,
    });
  }
}
