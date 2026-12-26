import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth } from '@nestjs/swagger';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { AuthService } from '../auth/services/auth.service';
import { ClassesRepository } from '../classes/classes.repository';
import { GroupsRepository } from '../groups/repositories/groups.repository';
import { RecordsRepository } from '../records/repositories/records.repository';
import { ResultsRepository } from '../results/results.repository';
import { UsersRepository } from '../users/repositories/users.repository';
import { DeleteAccountDto } from './delete-account.dto';
import type { SessionRequest } from '../auth/interfaces/session.interface';

@Controller('account')
export class AccountController {
  constructor(
    private authService: AuthService,
    private activitiesDB: SharedActivitiesRepository,
    private groupsDB: GroupsRepository,
    private recordsDB: RecordsRepository,
    private resultsDB: ResultsRepository,
    private classesDB: ClassesRepository,
    private usersDB: UsersRepository,
  ) {}

  /** The activities stay, without an author. A POST because it has a body. */
  @Post('/delete')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access_token')
  @UseGuards(AuthGuard('jwt'))
  async deleteAccount(
    @Req() { user }: SessionRequest,
    @Body() { currentPassword }: DeleteAccountDto,
  ): Promise<{ message: string }> {
    await this.authService.checkCurrentPassword(user, currentPassword);
    const userId = String(user._id);
    await this.activitiesDB.removeAuthor(userId);
    await this.groupsDB.removeUser(userId);
    await this.recordsDB.delete(userId);
    await this.classesDB.removeUser(userId);
    await this.resultsDB.deleteByUser(userId);
    // The last one: if something fails before, it can be tried again.
    await this.usersDB.delete(userId);
    return { message: 'Account Successfully Deleted' };
  }
}
