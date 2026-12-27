import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { setting } from './shared/settings';
import { AccountModule } from './account/account.module';
import { ActivitiesModule } from './activities/activities.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ClassesModule } from './classes/classes.module';
import { GamesModule } from './games/games.module';
import { ReportsModule } from './reports/reports.module';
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
    MongooseModule.forRootAsync({
      // Each instance of the API has its own connections, and the database
      // only takes some hundreds.
      useFactory: () => ({ uri: setting('MONGODB_URI'), maxPoolSize: 10 }),
    }),
    UsersModule,
    ActivitiesModule,
    AuthModule,
    AccountModule,
    ResultsModule,
    ClassesModule,
    GamesModule,
    ReportsModule,
    SiteErrorsModule,
  ],
  providers: [
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: DatabaseErrorFilter },
  ],
})
export class AppModule {}
