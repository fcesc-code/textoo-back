import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { AttemptsModule } from '../shared/attempts/attempts.module';
import { ResultsController } from './results.controller';
import { ResultsDataModule } from './results-data.module';
import { ResultsService } from './results.service';

@Module({
  imports: [ActivitiesModule, AttemptsModule, ResultsDataModule],
  controllers: [ResultsController],
  providers: [ResultsService],
  exports: [ResultsDataModule, ResultsService],
})
export class ResultsModule {}
