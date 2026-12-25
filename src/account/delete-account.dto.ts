import { PickType } from '@nestjs/swagger';
import { ChangePasswordDto } from '../auth/dtos/change-password.dto';

export class DeleteAccountDto extends PickType(ChangePasswordDto, [
  'currentPassword',
]) {}
