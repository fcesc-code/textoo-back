import {
  Controller,
  Body,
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
import { DB_USERS_COLLECTION } from '../../shared/constants/collections';
import { CreateUserInput, UpdateUserInput } from '../dtos/user-input.dtos';
import { UsersRepository } from '../repositories/users.repository';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { OwnIdGuard } from '../../auth/guards/own-id.guard';
import { AttemptsService } from '../../shared/attempts/attempts.service';
import { clientAddress } from '../../shared/attempts/client-address';

import { ExistUserAliasPipe } from '../pipes/exist-user-alias.pipe';
import { ExistUserEmailPipe } from '../pipes/exist-user-email.pipe';
import { ValidUserIdPipe } from '../pipes/valid-user-id.pipe';
import type { Response } from 'express';
import type { SessionRequest } from '../../auth/interfaces/session.interface';

@Controller(DB_USERS_COLLECTION)
export class UsersController {
  constructor(
    private userDB: UsersRepository,
    private attempts: AttemptsService,
  ) {}

  @Get('/all')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async getAll(@Res() res: Response): Promise<Response> {
    const data = await this.userDB.findAll();
    return res.status(HttpStatus.OK).json(data);
  }

  @Get('/:userId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('userId'))
  async getUser(
    @Res() res: Response,
    @Param('userId', ValidUserIdPipe) userId: string,
  ): Promise<Response> {
    const data = await this.userDB.findById(userId);
    // if (!data) {
    //   return res.status(HttpStatus.NOT_FOUND).json({
    //     message: 'User Not Found',
    //   });
    // }
    return res.status(HttpStatus.OK).json(data);
  }

  @Post()
  @UsePipes(ExistUserAliasPipe, ExistUserEmailPipe)
  async createUser(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Body() user: CreateUserInput,
  ): Promise<Response> {
    // const userExists = await this.userDB.exists(user);
    // if (userExists) {
    //   return res.status(HttpStatus.BAD_REQUEST).json({
    //     message: 'User already exists',
    //   });
    // }
    await this.attempts.add([
      { of: ['register', clientAddress(req)], max: 100, minutes: 60 },
    ]);
    const data = await this.userDB.create(user);
    return res.status(HttpStatus.CREATED).json({
      message: 'User Successfully Created',
      user: data,
    });
  }

  @Put('/:userId')
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'), OwnIdGuard('userId'))
  async updateUser(
    @Res() res: Response,
    @Param('userId', ValidUserIdPipe) userId: string,
    @Body() changes: UpdateUserInput,
  ): Promise<Response> {
    const userExists = await this.userDB.findById(userId);
    if (!userExists) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        message: 'User does not exist',
      });
    }
    const data = await this.userDB.update(userId, changes);
    return res.status(HttpStatus.OK).json({
      message: 'User Successfully Updated',
      user: data,
    });
  }
}
