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
import { ClassesService } from './classes.service';
import { ClassActivitiesInput, ClassInput, JoinInput } from './dtos/class.dto';
import type { SessionRequest } from '../auth/interfaces/session.interface';

@Controller('classes')
@ApiBearerAuth('access_token')
@UseGuards(AuthGuard('jwt'))
export class ClassesController {
  constructor(
    private classes: ClassesService,
    private attempts: AttemptsService,
  ) {}

  @Get()
  async list(@Req() { user }: SessionRequest) {
    return this.classes.list(String(user._id));
  }

  @Post()
  async create(@Req() { user }: SessionRequest, @Body() input: ClassInput) {
    return this.classes.create(String(user._id), input);
  }

  @Post('/join')
  @HttpCode(HttpStatus.OK)
  async join(@Req() { user }: SessionRequest, @Body() { code }: JoinInput) {
    const id = String(user._id);
    // The codes are short: nobody has to be able to try them all.
    await this.attempts.add([{ of: ['join', id], max: 20, minutes: 60 }]);
    return this.classes.join(id, code);
  }

  @Get('/:id')
  async getAsStudent(@Req() { user }: SessionRequest, @Param('id') id: string) {
    return this.classes.asStudent(id, String(user._id));
  }

  @Get('/:id/results')
  async getAsTeacher(@Req() { user }: SessionRequest, @Param('id') id: string) {
    return this.classes.asTeacher(id, String(user._id));
  }

  @Get('/:id/results/:student')
  async getStudent(
    @Req() { user }: SessionRequest,
    @Param('id') id: string,
    @Param('student') student: string,
  ) {
    return this.classes.student(id, String(user._id), student);
  }

  @Put('/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async change(
    @Req() { user }: SessionRequest,
    @Param('id') id: string,
    @Body() input: ClassInput,
  ) {
    await this.classes.change(id, String(user._id), input);
  }

  @Put('/:id/activities')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setActivities(
    @Req() { user }: SessionRequest,
    @Param('id') id: string,
    @Body() { activities, gradable }: ClassActivitiesInput,
  ) {
    await this.classes.setActivities(
      id,
      String(user._id),
      activities,
      gradable,
    );
  }

  @Delete('/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Req() { user }: SessionRequest, @Param('id') id: string) {
    await this.classes.delete(id, String(user._id));
  }

  /** To leave a class. */
  @Delete('/:id/members/me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(@Req() { user }: SessionRequest, @Param('id') id: string) {
    const member = String(user._id);
    await this.classes.removeMember(id, member, member);
  }

  @Delete('/:id/members/:member')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMember(
    @Req() { user }: SessionRequest,
    @Param('id') id: string,
    @Param('member') member: string,
  ) {
    await this.classes.removeMember(id, String(user._id), member);
  }
}
