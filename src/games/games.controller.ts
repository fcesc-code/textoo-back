import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AttemptsService } from '../shared/attempts/attempts.service';
import { GameAnswerInput, GameInput, GradableInput } from './dtos/game.dto';
import { GamesService } from './games.service';
import type { SessionRequest } from '../auth/interfaces/session.interface';

/** The players see the game in Firestore, but only the API changes it. */
@Controller('games')
@ApiBearerAuth('access_token')
@UseGuards(AuthGuard('jwt'))
export class GamesController {
  constructor(
    private games: GamesService,
    private attempts: AttemptsService,
  ) {}

  /** Those that I organize. */
  @Get()
  async list(@Req() { user }: SessionRequest) {
    return this.games.list(String(user._id));
  }

  /** Those that I can play. The time is for the clocks that are not right. */
  @Get('/pending')
  async listPending(@Req() { user }: SessionRequest) {
    const games = await this.games.listPending(String(user._id));
    return { games, now: Date.now() };
  }

  /** Those of a class, for its teacher and its students. */
  @Get('/class/:id')
  async listOfClass(@Req() { user }: SessionRequest, @Param('id') id: string) {
    return this.games.listOfClass(id, String(user._id));
  }

  @Post()
  async create(@Req() { user }: SessionRequest, @Body() input: GameInput) {
    const id = String(user._id);
    await this.attempts.add([{ of: ['game', id], max: 60, minutes: 60 }]);
    return { code: await this.games.create(id, input) };
  }

  @Put('/:code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @Req() { user }: SessionRequest,
    @Param('code') code: string,
    @Body() input: GameInput,
  ) {
    await this.games.update(code, String(user._id), input);
  }

  @Put('/:code/gradable')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setGradable(
    @Req() { user }: SessionRequest,
    @Param('code') code: string,
    @Body() { gradable }: GradableInput,
  ) {
    await this.games.setGradable(code, String(user._id), gradable);
  }

  @Delete('/:code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Req() { user }: SessionRequest, @Param('code') code: string) {
    await this.games.delete(code, String(user._id));
  }

  /** The time is for the clocks that are not right. */
  @Post('/:code/join')
  @HttpCode(HttpStatus.OK)
  async join(@Req() { user }: SessionRequest, @Param('code') code: string) {
    const id = String(user._id);
    await this.attempts.add([{ of: ['game-join', id], max: 120, minutes: 60 }]);
    return { ...(await this.games.join(code, user)), now: Date.now() };
  }

  @Post('/:code/here')
  @HttpCode(HttpStatus.NO_CONTENT)
  async here(@Req() { user }: SessionRequest, @Param('code') code: string) {
    await this.games.here(code, user);
  }

  @Post('/:code/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(@Req() { user }: SessionRequest, @Param('code') code: string) {
    await this.games.leave(code, String(user._id));
  }

  @Post('/:code/answer')
  @HttpCode(HttpStatus.OK)
  async answer(
    @Req() { user }: SessionRequest,
    @Param('code') code: string,
    @Body() input: GameAnswerInput,
  ) {
    return this.games.answer(code, String(user._id), input);
  }

  @Post('/:code/close')
  @HttpCode(HttpStatus.OK)
  async close(@Param('code') code: string) {
    return this.games.closeIfDone(code);
  }
}
