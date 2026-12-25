import { ArgumentsHost, BadRequestException, Catch } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Error as MongooseError } from 'mongoose';

const DUPLICATE_KEY = 11000;

/** Data that the database rejects is a mistake of the request, not a failure. */
@Catch()
export class DatabaseErrorFilter extends BaseExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    super.catch(this.translate(error), host);
  }

  private translate(error: any) {
    if (error?.code === DUPLICATE_KEY) {
      const [field = 'value'] = Object.keys(error.keyPattern ?? {});
      return new BadRequestException(`This ${field} already exists`);
    }
    if (
      error instanceof MongooseError.ValidationError ||
      error instanceof MongooseError.CastError
    ) {
      return new BadRequestException('Some values are not valid');
    }
    return error;
  }
}
