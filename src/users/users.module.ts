import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { UsersController } from './controllers/users.controller';
import { MODELS } from './models/users.models';
import { UsersRepository } from './repositories/users.repository';
import { UserSchema } from './schemas/users.schemas';
import { AttemptsModule } from './../shared/attempts/attempts.module';

@Module({
  imports: [
    AttemptsModule,
    MongooseModule.forFeature([
      {
        name: MODELS.user,
        schema: UserSchema,
      },
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
