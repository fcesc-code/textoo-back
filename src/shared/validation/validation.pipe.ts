import { ValidationPipe } from '@nestjs/common';

/**
 * Checks the body of every request against its class, and drops the fields that
 * the class does not declare.
 */
export const createValidationPipe = () =>
  new ValidationPipe({
    whitelist: true,
    forbidUnknownValues: true,
    transformOptions: { exposeUnsetFields: false },
  });
