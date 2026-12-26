import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import {
  DB_ACTIVITIES_COLLECTION,
  DB_GROUPS_COLLECTION,
  DB_USERS_COLLECTION,
  DB_RECORDS_COLLECTION,
} from './shared/constants/collections';
import { setting } from './shared/settings';
import { AccountModule } from './account/account.module';
import { ActivitiesModule } from './activities/activities.module';
import { UsersModule } from './users/users.module';
import { GroupsModule } from './groups/groups.module';
import { AuthModule } from './auth/auth.module';
import { RecordsModule } from './records/records.module';
import { ClassesModule } from './classes/classes.module';
import { GamesModule } from './games/games.module';
import { ResultsModule } from './results/results.module';
import { SiteErrorsModule } from './site-errors/site-errors.module';
import { DatabaseErrorFilter } from './shared/filters/database-error.filter';
import { createValidationPipe } from './shared/validation/validation.pipe';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: ['.env.development.local', '.env.production.local'],
      isGlobal: true,
      expandVariables: true,
    }),
    ...[
      DB_ACTIVITIES_COLLECTION,
      DB_GROUPS_COLLECTION,
      DB_USERS_COLLECTION,
      DB_RECORDS_COLLECTION,
    ].map((connectionName) =>
      MongooseModule.forRootAsync({
        connectionName,
        useFactory: () => ({ uri: setting('MONGODB_URI') }),
      }),
    ),
    UsersModule,
    GroupsModule,
    ActivitiesModule,
    RecordsModule,
    AuthModule,
    AccountModule,
    ResultsModule,
    ClassesModule,
    GamesModule,
    SiteErrorsModule,
  ],
  providers: [
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: DatabaseErrorFilter },
  ],
})
export class AppModule {}
