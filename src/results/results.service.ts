import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { ResultInput } from './dtos/result-input.dto';
import { grade, pointsOf } from './grade';
import { Result } from './results.interfaces';
import { ResultsRepository } from './results.repository';

@Injectable()
export class ResultsService {
  constructor(
    private resultsDB: ResultsRepository,
    private activitiesDB: SharedActivitiesRepository,
  ) {}

  /** Marks what was answered and keeps it. */
  async save(
    user: string,
    input: ResultInput,
    gameCode?: string,
  ): Promise<Result> {
    const document = await this.activitiesDB.findById(input.activityId);
    if (!document) throw new NotFoundException('Activity not found');
    const activity = JSON.parse(JSON.stringify(document));
    const answers = grade(activity, input);
    if (!answers) {
      throw new BadRequestException('This activity cannot be played');
    }
    const perQuestion = activity.scores?.scorePerQuestion || 1;
    const { correct, incorrect, unanswered, details } = answers;
    const result = await this.resultsDB.create({
      correct,
      incorrect,
      unanswered,
      details,
      user,
      activity: input.activityId,
      type: activity.type,
      language: activity.language,
      title: activity.title,
      played: new Date(),
      seconds: input.seconds,
      game: !!input.game,
      ...(gameCode ? { gameCode } : {}),
      points: pointsOf(answers, perQuestion),
      maxPoints: perQuestion * details.length,
    });
    await this.activitiesDB.addPlay(input.activityId, async () => {
      const id = input.activityId;
      return (await this.resultsDB.countByActivity([id])).get(id) ?? 1;
    });
    return result;
  }
}
