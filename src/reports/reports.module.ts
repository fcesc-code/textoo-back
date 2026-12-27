import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { ClassesModule } from '../classes/classes.module';
import { GamesModule } from '../games/games.module';
import { ResultsModule } from '../results/results.module';
import { UsersModule } from '../users/users.module';
import { ReportsController } from './reports.controller';

@Module({
  imports: [
    ActivitiesModule,
    ClassesModule,
    GamesModule,
    ResultsModule,
    UsersModule,
  ],
  controllers: [ReportsController],
})
export class ReportsModule {}
