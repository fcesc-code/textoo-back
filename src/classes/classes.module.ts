import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { ResultsModule } from '../results/results.module';
import { AttemptsModule } from '../shared/attempts/attempts.module';
import { UsersModule } from '../users/users.module';
import { ClassesDataModule } from './classes-data.module';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';

@Module({
  imports: [
    ActivitiesModule,
    AttemptsModule,
    ClassesDataModule,
    ResultsModule,
    UsersModule,
  ],
  controllers: [ClassesController],
  providers: [ClassesService],
  exports: [ClassesDataModule, ClassesService],
})
export class ClassesModule {}
