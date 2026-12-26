import { Module } from '@nestjs/common';
import { AttemptsModule } from '../shared/attempts/attempts.module';
import { SiteErrorsController } from './site-errors.controller';

@Module({
  imports: [AttemptsModule],
  controllers: [SiteErrorsController],
})
export class SiteErrorsModule {}
