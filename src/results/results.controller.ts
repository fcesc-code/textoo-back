import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { AccessService } from '../activities/services/access.service';
import { SolutionsService } from '../activities/services/solutions.service';
import { AttemptsService } from '../shared/attempts/attempts.service';
import { isMongoId } from 'class-validator';
import { Period, since, weeksOf } from './dtos/period.dto';
import { LanguageFilter } from './dtos/language.dto';
import { Result } from './results.interfaces';
import { ResultInput } from './dtos/result-input.dto';
import { ResultsRepository } from './results.repository';
import { ResultsService } from './results.service';
import {
  byActivity,
  byQuestion,
  byType,
  byWeek,
  hardestQuestions,
  stuckQuestions,
  totals,
  trend,
} from './statistics';
import type { SessionRequest } from '../auth/interfaces/session.interface';

/** Some old ones are written in capital letters. */
const languageOf = ({ language }: Result) => (language ?? '').toLowerCase();

@Controller('results')
@ApiBearerAuth('access_token')
@UseGuards(AuthGuard('jwt'))
export class ResultsController {
  constructor(
    private results: ResultsService,
    private resultsDB: ResultsRepository,
    private activitiesDB: SharedActivitiesRepository,
    private attempts: AttemptsService,
    private access: AccessService,
    private solutions: SolutionsService,
  ) {}

  @Post()
  async create(@Req() { user }: SessionRequest, @Body() input: ResultInput) {
    const id = String(user._id);
    await this.attempts.add([{ of: ['result', id], max: 300, minutes: 60 }]);
    const activity: any = await this.activitiesDB.findById(input.activityId);
    // The marks also say what is right.
    if (activity) {
      await this.access.check(activity, id);
      await this.solutions.check(activity, id);
    }
    const { correct, incorrect, unanswered, points, maxPoints } =
      await this.results.save(id, input);
    return { correct, incorrect, unanswered, points, maxPoints };
  }

  /** The progress of who asks for it. */
  @Get('/me')
  async getMine(
    @Req() { user }: SessionRequest,
    @Query() { language }: LanguageFilter,
  ) {
    const all = await this.resultsDB.findByUser(String(user._id));
    const wanted: string[] = language ?? [];
    const results = wanted.length
      ? all.filter((result) => wanted.includes(languageOf(result)))
      : all;
    const activities = byActivity(results);
    const found = await this.activitiesDB.findTitles(
      activities.map(({ activity }) => activity),
    );
    const keywords = new Map(found.map((a) => [String(a._id), a.keywords]));
    return {
      // Of all the results, to choose another one.
      languages: [...new Set(all.map(languageOf))].filter(Boolean).sort(),
      totals: totals(results),
      trend: trend(results),
      weeks: byWeek(results),
      types: byType(results),
      activities: activities.map((activity) => ({
        ...activity,
        keywords: keywords.get(activity.activity) ?? [],
      })),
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

  /** How others do in the activities of who asks for it, without names. */
  @Get('/authored')
  async getAuthored(@Req() { user }: SessionRequest, @Query() period: Period) {
    const id = String(user._id);
    const activities = await this.activitiesDB.findByUserId(id, true);
    const results = await this.resultsDB.findByActivities(
      activities.map(({ _id }) => String(_id)),
      id,
      since(period),
    );
    return {
      ...this.overview(results, period),
      types: byType(results),
      activities: byActivity(results),
      hardest: hardestQuestions(results),
    };
  }

  @Get('/authored/:id')
  async getAuthoredActivity(
    @Req() { user }: SessionRequest,
    @Param('id') activityId: string,
    @Query() period: Period,
  ) {
    const id = String(user._id);
    const activity: any = isMongoId(activityId)
      ? await this.activitiesDB.findById(activityId)
      : null;
    // The same answer for those of other people.
    if (!activity || String(activity.author) !== id) {
      throw new NotFoundException('Activity not found');
    }
    const results = await this.resultsDB.findByActivities(
      [activityId],
      id,
      since(period),
    );
    return {
      title: activity.title,
      type: activity.type,
      ...this.overview(results, period),
      questions: byQuestion(results),
    };
  }

  private overview(results: Result[], period: Period) {
    return {
      totals: totals(results),
      people: new Set(results.map(({ user }) => user)).size,
      trend: trend(results),
      weeks: byWeek(results, new Date(), weeksOf(period)),
    };
  }
}
