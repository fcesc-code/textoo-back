import { applyDecorators } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';

/**
 * What a new password needs. Those of before are still good to log in.
 * bcrypt ignores what comes after 72 characters.
 */
export const IsNewPassword = () =>
  applyDecorators(
    IsString(),
    Length(10, 72),
    Matches(/\p{Lu}/u, { message: 'password needs an upper case letter' }),
    Matches(/\p{Ll}/u, { message: 'password needs a lower case letter' }),
    Matches(/\d.*\d/s, { message: 'password needs two digits' }),
    Matches(/[^\p{L}\p{N}\s]/u, { message: 'password needs a symbol' }),
  );
