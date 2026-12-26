import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DB_GROUPS_COLLECTION } from '../shared/constants/collections';
import { PlayersRepository } from './players.repository';
import { PLAYERS, PlayersSchema } from './players.schema';

/** Apart from the games, for those who only need to know who is playing. */
@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: PLAYERS, schema: PlayersSchema }],
      DB_GROUPS_COLLECTION,
    ),
  ],
  providers: [PlayersRepository],
  exports: [PlayersRepository],
})
export class PlayersModule {}
