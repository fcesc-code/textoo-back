import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DB_USERS_COLLECTION } from '../../shared/constants/collections';
import { AttemptsSchema } from './attempts.schema';
import { ATTEMPTS, AttemptsService } from './attempts.service';

@Module({
  imports: [
    MongooseModule.forFeature(
      [{ name: ATTEMPTS, schema: AttemptsSchema }],
      DB_USERS_COLLECTION,
    ),
  ],
  providers: [AttemptsService],
  exports: [AttemptsService],
})
export class AttemptsModule {}
