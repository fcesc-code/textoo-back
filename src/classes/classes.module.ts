import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivitiesModule } from '../activities/activities.module';
import { ResultsModule } from '../results/results.module';
import { AttemptsModule } from '../shared/attempts/attempts.module';
import { DB_GROUPS_COLLECTION } from '../shared/constants/collections';
import { UsersModule } from '../users/users.module';
import { ClassesController } from './classes.controller';
import { ClassesRepository } from './classes.repository';
import { CLASSES, ClassSchema } from './classes.schema';
import { ClassesService } from './classes.service';

@Module({
  imports: [
    ActivitiesModule,
    AttemptsModule,
    ResultsModule,
    UsersModule,
    MongooseModule.forFeature(
      [{ name: CLASSES, schema: ClassSchema }],
      DB_GROUPS_COLLECTION,
    ),
  ],
  controllers: [ClassesController],
  providers: [ClassesRepository, ClassesService],
  exports: [ClassesRepository],
})
export class ClassesModule {}
