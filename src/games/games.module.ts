import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivitiesModule } from '../activities/activities.module';
import { ResultsModule } from '../results/results.module';
import { AttemptsModule } from '../shared/attempts/attempts.module';
import { DB_GROUPS_COLLECTION } from '../shared/constants/collections';
import { UsersModule } from '../users/users.module';
import { FirestoreGameStore } from './firestore-game-store';
import { GameStore } from './game-store';
import { GamesController } from './games.controller';
import { GamesService } from './games.service';
import { PlayersModule } from './players.module';
import { TURNS, TurnsSchema } from './turns.schema';
import { TurnsService } from './turns.service';

@Module({
  imports: [
    ActivitiesModule,
    AttemptsModule,
    PlayersModule,
    ResultsModule,
    UsersModule,
    MongooseModule.forFeature(
      [{ name: TURNS, schema: TurnsSchema }],
      DB_GROUPS_COLLECTION,
    ),
  ],
  controllers: [GamesController],
  providers: [
    GamesService,
    TurnsService,
    { provide: GameStore, useClass: FirestoreGameStore },
  ],
})
export class GamesModule {}
