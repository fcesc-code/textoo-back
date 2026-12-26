import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isMongoId } from 'class-validator';
import { SharedActivitiesRepository } from '../activities/repositories/shared.activities.repository';
import { canTeach } from '../activities/services/access.service';
import { Result } from '../results/results.interfaces';
import { ResultsRepository } from '../results/results.repository';
import {
  byActivity,
  byType,
  byWeek,
  groupBy,
  hardestQuestions,
  stuckQuestions,
  totals,
  trend,
} from '../results/statistics';
import { CLASS_SIZE } from '../shared/constants/class-size';
import { UsersRepository } from '../users/repositories/users.repository';
import { ClassesRepository } from './classes.repository';
import { ClassDocument } from './classes.schema';

const MAX_CLASSES = 50;
const NOBODY = '(compte esborrat)';

@Injectable()
export class ClassesService {
  constructor(
    private classesDB: ClassesRepository,
    private resultsDB: ResultsRepository,
    private activitiesDB: SharedActivitiesRepository,
    private usersDB: UsersRepository,
  ) {}

  async list(user: string) {
    const [teaching, attending] = await Promise.all([
      this.classesDB.findByOwner(user),
      this.classesDB.findByMember(user),
    ]);
    const names = await this.aliases(attending.map(({ owner }) => owner));
    return {
      teaching: teaching.map(({ _id, name, code, members, activities }) => ({
        _id,
        name,
        code,
        members: members.length,
        activities: activities.length,
      })),
      attending: attending.map(({ _id, name, owner, activities }) => ({
        _id,
        name,
        teacher: names.get(owner) ?? NOBODY,
        activities: activities.length,
      })),
    };
  }

  async create(user: string, name: string) {
    const { length } = await this.classesDB.findByOwner(user);
    if (length >= MAX_CLASSES)
      throw new BadRequestException('Too many classes');
    const { _id, code } = await this.classesDB.create(user, name);
    return { _id, name, code };
  }

  async join(user: string, code: string) {
    const found = await this.classesDB.findByCode(code);
    if (!found) throw new NotFoundException('Class not found');
    if (found.owner === user) {
      throw new BadRequestException('This class is yours');
    }
    const joined = await this.classesDB.addMember(found._id, user, CLASS_SIZE);
    if (!joined) throw new BadRequestException('The class is full');
    return { _id: found._id, name: found.name };
  }

  /** What a student sees: what there is to do, and how it went. */
  async asStudent(id: string, user: string) {
    const found = await this.find(id);
    if (!found.members.some((member) => member.user === user)) {
      throw new NotFoundException('Class not found');
    }
    const [activities, results, names] = await Promise.all([
      this.activities(found),
      this.results(found, [user]),
      this.aliases([found.owner]),
    ]);
    const done = new Map(byActivity(results).map((a) => [a.activity, a]));
    return {
      _id: found._id,
      name: found.name,
      teacher: names.get(found.owner) ?? NOBODY,
      activities: activities.map((activity) => ({
        ...activity,
        played: done.get(activity.activity)?.played ?? 0,
        last: done.get(activity.activity)?.last ?? null,
      })),
    };
  }

  /** What the teacher sees: each student and where the class gets stuck. */
  async asTeacher(id: string, user: string) {
    const found = await this.findOwn(id, user);
    const members = found.members.map((member) => member.user);
    const [activities, results, names] = await Promise.all([
      this.activities(found),
      this.results(found, members),
      this.aliases(members),
    ]);
    const done = new Map(byActivity(results).map((a) => [a.activity, a]));
    const ofStudent = groupBy(results, (result) => result.user);
    return {
      _id: found._id,
      name: found.name,
      code: found.code,
      totals: totals(results),
      trend: trend(results),
      weeks: byWeek(results),
      types: byType(results),
      hardest: hardestQuestions(results),
      activities: activities.map((activity) => {
        const { people, played, accuracy } = done.get(activity.activity) ?? {
          people: 0,
          played: 0,
          accuracy: null,
        };
        return { ...activity, people, played, accuracy };
      }),
      students: found.members
        .map(({ user: student, joined }) => {
          const list = ofStudent.get(student) ?? [];
          const { played, accuracy } = totals(list);
          return {
            user: student,
            alias: names.get(student) ?? NOBODY,
            joined,
            played,
            accuracy,
            done: new Set(list.map(({ activity }) => activity)).size,
            lastPlayed: list[list.length - 1]?.played ?? null,
          };
        })
        .sort((a, b) => a.alias.localeCompare(b.alias, 'ca')),
    };
  }

  async student(id: string, user: string, student: string) {
    const found = await this.findOwn(id, user);
    if (!found.members.some((member) => member.user === student)) {
      throw new NotFoundException('Student not found');
    }
    const [results, names] = await Promise.all([
      this.results(found, [student]),
      this.aliases([student]),
    ]);
    return {
      alias: names.get(student) ?? NOBODY,
      className: found.name,
      totals: totals(results),
      trend: trend(results),
      weeks: byWeek(results),
      types: byType(results),
      activities: byActivity(results),
      stuck: stuckQuestions(results, 10),
    };
  }

  async rename(id: string, user: string, name: string) {
    await this.findOwn(id, user);
    await this.classesDB.update(id, { name });
  }

  async setActivities(id: string, user: string, activities: string[]) {
    const { activities: before } = await this.findOwn(id, user);
    const added = activities.filter((activity) => !before.includes(activity));
    const found = await this.activitiesDB.findTitles(added);
    if (
      found.length !== added.length ||
      !found.every((activity) => canTeach(activity, user))
    ) {
      throw new BadRequestException('Some activities do not exist');
    }
    await this.classesDB.update(id, { activities });
  }

  async delete(id: string, user: string) {
    await this.findOwn(id, user);
    await this.classesDB.delete(id);
  }

  /** The teacher can remove anybody, and the students only themselves. */
  async removeMember(id: string, user: string, member: string) {
    if (user === member) await this.find(id);
    else await this.findOwn(id, user);
    await this.classesDB.removeMember(id, member);
  }

  private async find(id: string): Promise<ClassDocument> {
    const found = isMongoId(id) ? await this.classesDB.findById(id) : null;
    if (!found) throw new NotFoundException('Class not found');
    return found;
  }

  /** The same answer for the classes of others and for those missing. */
  private async findOwn(id: string, user: string): Promise<ClassDocument> {
    const found = await this.find(id);
    if (found.owner !== user) throw new NotFoundException('Class not found');
    return found;
  }

  /** Only of the activities of the class, and since each one joined it. */
  private async results(
    { activities, members }: ClassDocument,
    users: string[],
  ): Promise<Result[]> {
    const joined = new Map(members.map((m) => [m.user, m.joined.getTime()]));
    const results = await this.resultsDB.findByMembers(activities, users);
    return results.filter(
      ({ user, played }) => played.getTime() >= (joined.get(user) ?? Infinity),
    );
  }

  /** In the order of the class, without those that were deleted. */
  private async activities({ activities, owner }: ClassDocument) {
    const found = await this.activitiesDB.findTitles(activities);
    const byId = new Map(found.map((a) => [String(a._id), a]));
    return activities.flatMap((id) => {
      const activity = byId.get(id);
      // Its author can have kept it for their own classes.
      if (!activity || !canTeach(activity, owner)) return [];
      return [{ activity: id, title: activity.title, type: activity.type }];
    });
  }

  private async aliases(ids: string[]): Promise<Map<string, string>> {
    const users = await this.usersDB.findAliases(ids);
    return new Map(users.map(({ _id, alias }) => [String(_id), alias]));
  }
}
