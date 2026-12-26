import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AttemptsSchema } from './attempts.schema';
import { ATTEMPTS, AttemptsService } from './attempts.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: ATTEMPTS, schema: AttemptsSchema }]),
  ],
  providers: [AttemptsService],
  exports: [AttemptsService],
})
export class AttemptsModule {}
