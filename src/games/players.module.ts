import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PlayersRepository } from './players.repository';
import { PLAYERS, PlayersSchema } from './players.schema';

/** Apart from the games, for those who only need to know who is playing. */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: PLAYERS, schema: PlayersSchema }]),
  ],
  providers: [PlayersRepository],
  exports: [PlayersRepository],
})
export class PlayersModule {}
