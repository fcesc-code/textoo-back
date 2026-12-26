import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { AuthModule } from '../auth/auth.module';
import { ClassesModule } from '../classes/classes.module';
import { ResultsModule } from '../results/results.module';
import { UsersModule } from '../users/users.module';
import { AccountController } from './account.controller';
import { OldDataRepository } from './old-data.repository';

@Module({
  imports: [
    ActivitiesModule,
    AuthModule,
    ResultsModule,
    ClassesModule,
    UsersModule,
  ],
  controllers: [AccountController],
  providers: [OldDataRepository],
})
export class AccountModule {}
