import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClassesRepository } from './classes.repository';
import { CLASSES, ClassSchema } from './classes.schema';

/** Apart from the classes, for those who only need to know who is in them. */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: CLASSES, schema: ClassSchema }]),
  ],
  providers: [ClassesRepository],
  exports: [ClassesRepository],
})
export class ClassesDataModule {}
