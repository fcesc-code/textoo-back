import { ApiProperty, PickType } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { CreateUserInput } from '../../users/dtos/user-input.dtos';

/** The new password follows the same rules as the one of a new account. */
export class ChangePasswordDto extends PickType(CreateUserInput, ['password']) {
  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  currentPassword: string;
}
