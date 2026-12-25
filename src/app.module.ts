import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import {
  DB_ACTIVITIES_KEYS,
  DB_ACTIVITIES_COLLECTION,
  DB_GROUPS_KEYS,
  DB_GROUPS_COLLECTION,
  DB_USERS_KEYS,
  DB_USERS_COLLECTION,
  DB_RECORDS_KEYS,
  DB_RECORDS_COLLECTION,
} from './keys/BBDD.KEYS';
import { ActivitiesModule } from './activities/activities.module';
import { UsersModule } from './users/users.module';
import { GroupsModule } from './groups/groups.module';
import { AuthModule } from './auth/auth.module';
import { RecordsModule } from './records/records.module';
import { DatabaseErrorFilter } from './shared/filters/database-error.filter';
import { createValidationPipe } from './shared/validation/validation.pipe';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: ['.env.development.local', '.env.production.local'],
      isGlobal: true,
      expandVariables: true,
    }),
    MongooseModule.forRoot(
      process.env.DB_ACTIVITIES_KEYS || DB_ACTIVITIES_KEYS,
      {
        connectionName: DB_ACTIVITIES_COLLECTION,
      },
    ),
    MongooseModule.forRoot(process.env.DB_GROUPS_KEYS || DB_GROUPS_KEYS, {
      connectionName: DB_GROUPS_COLLECTION,
    }),
    MongooseModule.forRoot(process.env.DB_USERS_KEYS || DB_USERS_KEYS, {
      connectionName: DB_USERS_COLLECTION,
    }),
    MongooseModule.forRoot(process.env.DB_RECORDS_KEYS || DB_RECORDS_KEYS, {
      connectionName: DB_RECORDS_COLLECTION,
    }),
    UsersModule,
    GroupsModule,
    ActivitiesModule,
    RecordsModule,
    AuthModule,
  ],
  providers: [
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: DatabaseErrorFilter },
  ],
})
export class AppModule {}
