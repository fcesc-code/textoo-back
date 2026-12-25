import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { DB_USERS_COLLECTION } from '../shared/constants/collections';
import { UsersController } from './controllers/users.controller';
import { MODELS } from './models/users.models';
import { UsersRepository } from './repositories/users.repository';
import { UserSchema } from './schemas/users.schemas';
import { AttemptsModule } from './../shared/attempts/attempts.module';

@Module({
  imports: [
    AttemptsModule,
    MongooseModule.forFeature(
      [
        {
          name: MODELS.user,
          schema: UserSchema,
        },
      ],
      DB_USERS_COLLECTION,
    ),
  ],
  controllers: [UsersController],
  providers: [UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
