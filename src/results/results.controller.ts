import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { AttemptsService } from '../shared/attempts/attempts.service';
import { ResultInput } from './dtos/result-input.dto';
import { grade } from './grade';
import { ResultsRepository } from './results.repository';
import {
  byActivity,
  byType,
  byWeek,
  stuckQuestions,
  totals,
  trend,
} from './statistics';

@Controller('results')
@ApiBearerAuth('access_token')
@UseGuards(AuthGuard('jwt'))
export class ResultsController {
  constructor(
    private resultsDB: ResultsRepository,
    private activitiesDB: SharedActivitiesRepository,
    private attempts: AttemptsService,
  ) {}

  @Post()
  async create(@Req() { user }, @Body() input: ResultInput) {
    const id = String(user._id);
    await this.attempts.add([{ of: ['result', id], max: 300, minutes: 60 }]);
    const document = await this.activitiesDB.findById(input.activityId);
    if (!document) throw new NotFoundException('Activity not found');
    const activity = JSON.parse(JSON.stringify(document));
    const answers = grade(activity, input);
    if (!answers) {
      throw new BadRequestException('This activity cannot be played');
    }
    const perQuestion = activity.scores?.scorePerQuestion || 1;
    const { correct, incorrect, unanswered } = answers;
    const points = perQuestion * correct;
    const maxPoints = perQuestion * answers.details.length;
    await this.resultsDB.create({
      ...answers,
      user: id,
      activity: input.activityId,
      type: activity.type,
      language: activity.language,
      title: activity.title,
      played: new Date(),
      seconds: input.seconds,
      game: !!input.game,
      points,
      maxPoints,
    });
    return { correct, incorrect, unanswered, points, maxPoints };
  }

  /** The progress of who asks for it. */
  @Get('/me')
  async getMine(@Req() { user }) {
    const results = await this.resultsDB.findByUser(String(user._id));
    return {
      totals: totals(results),
      trend: trend(results),
      weeks: byWeek(results),
      types: byType(results),
      activities: byActivity(results),
      stuck: stuckQuestions(results),
      recent: results
        .slice(-10)
        .reverse()
        .map(({ activity, title, type, played, game, ...result }) => ({
          activity,
          title,
          type,
          played,
          game,
          accuracy: totals([result as any]).accuracy,
          points: result.points,
          maxPoints: result.maxPoints,
        })),
    };
  }
}
