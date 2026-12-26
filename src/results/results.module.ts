import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivitiesModule } from '../activities/activities.module';
import { AttemptsModule } from '../shared/attempts/attempts.module';
import { ResultsController } from './results.controller';
import { ResultsRepository } from './results.repository';
import { ResultsService } from './results.service';
import { RESULTS, ResultSchema } from './results.schema';

@Module({
  imports: [
    ActivitiesModule,
    AttemptsModule,
    MongooseModule.forFeature([{ name: RESULTS, schema: ResultSchema }]),
  ],
  controllers: [ResultsController],
  providers: [ResultsRepository, ResultsService],
  exports: [ResultsRepository, ResultsService],
})
export class ResultsModule {}
