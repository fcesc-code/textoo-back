import { Module } from '@nestjs/common';
import { ActivitiesModule } from '../activities/activities.module';
import { AuthModule } from '../auth/auth.module';
import { GroupsModule } from '../groups/groups.module';
import { RecordsModule } from '../records/records.module';
import { UsersModule } from '../users/users.module';
import { AccountController } from './account.controller';

@Module({
  imports: [
    ActivitiesModule,
    AuthModule,
    GroupsModule,
    RecordsModule,
    UsersModule,
  ],
  controllers: [AccountController],
})
export class AccountModule {}
