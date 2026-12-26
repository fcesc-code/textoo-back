import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AttemptsService } from '../shared/attempts/attempts.service';
import { clientAddress } from '../shared/attempts/client-address';
import { SiteErrorInput } from './site-error-input.dto';

/** The errors of the browsers, that otherwise nobody would know about. */
@Controller('site-errors')
export class SiteErrorsController {
  constructor(private attempts: AttemptsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async add(
    @Req() request: Request,
    @Body() { message, stack, page }: SiteErrorInput,
  ): Promise<void> {
    await this.attempts.add([
      { of: ['site-error', clientAddress(request)], max: 20, minutes: 60 },
      { of: ['site-errors'], max: 500, minutes: 60 * 24 },
    ]);
    // In one line, so that Google understands its fields.
    console.error(
      JSON.stringify({
        severity: 'ERROR',
        message: `Site error: ${clean(message)}`,
        stack: clean(stack),
        page: clean(page),
      }),
    );
  }
}

/** Without what could say who it is, or open something. */
const clean = (text: string) =>
  text
    .replace(/[^\s@/]+@[^\s@/]+/g, '(email)')
    .replace(/[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g, '(session)')
    .replace(/\?[^\s:)]*/g, '');
