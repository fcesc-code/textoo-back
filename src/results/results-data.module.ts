import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ResultsRepository } from './results.repository';
import { RESULTS, ResultSchema } from './results.schema';

/** Apart from the results, for those who only need to read them. */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: RESULTS, schema: ResultSchema }]),
  ],
  providers: [ResultsRepository],
  exports: [ResultsRepository],
})
export class ResultsDataModule {}
