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
  UsePipes,
} from '@nestjs/common';
import { DB_GROUPS_COLLECTION } from '../../shared/constants/collections';
import { CreateGroupInput, UpdateGroupInput } from '../dtos/group-input.dtos';
import { GroupOwnerGuard } from '../guards/group-owner.guard';
import { GroupsRepository } from '../repositories/groups.repository';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { ValidGroupIdPipe } from '../pipes/valid-id.group.pipe';
import { ExistGroupAliasPipe } from '../pipes/exist-alias-group.pipe';
import type { Response } from 'express';
import type { SessionRequest } from '../../auth/interfaces/session.interface';

@Controller(DB_GROUPS_COLLECTION)
export class GroupsController {
  constructor(private groupDB: GroupsRepository) {}

  @Get('/all')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getAll(@Res() res: Response): Promise<Response> {
    const data = await this.groupDB.findAll();
    return res.status(HttpStatus.OK).json(data);
  }

  @Get('/:groupId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getGroup(
    @Res() res: Response,
    @Param('groupId', ValidGroupIdPipe) groupId: string,
  ): Promise<Response> {
    const data = await this.groupDB.findById(groupId);
    // if (!data) {
    //   return res.status(HttpStatus.NOT_FOUND).json({
    //     message: 'Group Not Found',
    //   });
    // }
    return res.status(HttpStatus.OK).json(data);
  }

  @Post()
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(ExistGroupAliasPipe)
  async createGroup(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Body() group: CreateGroupInput,
  ): Promise<Response> {
    const groupExists = await this.groupDB.exists(group);
    if (groupExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'Group already exists',
      });
    }
    const data = await this.groupDB.create(group, String(req.user._id));
    return res.status(HttpStatus.CREATED).json({
      message: 'Group Successfully Created',
      group: data,
    });
  }

  @Delete('/:groupId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), GroupOwnerGuard)
  async deleteGroup(
    @Res() res: Response,
    @Param('groupId', ValidGroupIdPipe) groupId: string,
  ): Promise<Response> {
    // const idExists = await this.groupDB.findById(groupId);
    // if (!idExists) {
    //   return res.status(HttpStatus.BAD_REQUEST).json({
    //     message: 'Group does not exist',
    //   });
    // }
    const data = await this.groupDB.delete(groupId);
    return res.status(HttpStatus.OK).json({
      message: 'Group Successfully Deleted',
      group: data,
    });
  }

  @Put('/:groupId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), GroupOwnerGuard)
  async updateGroup(
    @Res() res: Response,
    @Param('groupId', ValidGroupIdPipe) groupId: string,
    @Body() changes: UpdateGroupInput,
  ): Promise<Response> {
    // const groupExists = await this.groupDB.findById(groupId);
    // if (!groupExists) {
    //   return res.status(HttpStatus.BAD_REQUEST).json({
    //     message: 'Group does not exist',
    //   });
    // }
    const data = await this.groupDB.update(groupId, changes);
    return res.status(HttpStatus.OK).json({
      message: 'Group Successfully Updated',
      group: data,
    });
  }
}
