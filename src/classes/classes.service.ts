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
import { ClassDocument, ClassSettings } from './classes.schema';
import { ClassInput } from './dtos/class.dto';

const MAX_CLASSES = 50;
const NOBODY = '(compte esborrat)';

/** Empty when nobody has written them. */
export const settingsOf = ({ subject, course, country }: ClassSettings) => ({
  subject: subject ?? '',
  course: course ?? '',
  country: country ?? '',
});

/** Only what a class has. What is not sent stays as it is. */
const settingsOf = ({ name, subject, course, country }: ClassInput) => ({
  name,
  ...(subject === undefined ? {} : { subject }),
  ...(course === undefined ? {} : { course }),
  ...(country === undefined ? {} : { country }),
});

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
      teaching: teaching.map((found) => ({
        _id: found._id,
        name: found.name,
        ...settingsOf(found),
        code: found.code,
        created: found.created,
        members: found.members.length,
        activities: found.activities.length,
      })),
      attending: attending.map((found) => ({
        _id: found._id,
        name: found.name,
        ...settingsOf(found),
        teacher: names.get(found.owner) ?? NOBODY,
        activities: found.activities.length,
      })),
    };
  }

  async create(user: string, input: ClassInput) {
    const { length } = await this.classesDB.findByOwner(user);
    if (length >= MAX_CLASSES)
      throw new BadRequestException('Too many classes');
    const { _id, code } = await this.classesDB.create(user, settingsOf(input));
    return { _id, name: input.name, code };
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
      ...settingsOf(found),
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
      ...settingsOf(found),
      code: found.code,
      created: found.created,
      totals: totals(results),
      trend: trend(results),
      weeks: byWeek(results),
      types: byType(results),
      hardest: hardestQuestions(results),
      activities: activities.map((activity) => {
        const { people, played, accuracy, lastPlayed } = done.get(
          activity.activity,
        ) ?? { people: 0, played: 0, accuracy: null, lastPlayed: null };
        return { ...activity, people, played, accuracy, lastPlayed };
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

  async change(id: string, user: string, input: ClassInput) {
    await this.findOwn(id, user);
    await this.classesDB.update(id, settingsOf(input));
  }

  async setActivities(
    id: string,
    user: string,
    activities: string[],
    gradable?: string[],
  ) {
    if (gradable?.some((activity) => !activities.includes(activity))) {
      throw new BadRequestException('Only the activities of the class count');
    }
    const { activities: before, assignments = [] } = await this.findOwn(
      id,
      user,
    );
    const added = activities.filter((activity) => !before.includes(activity));
    const found = await this.activitiesDB.findTitles(added);
    if (
      found.length !== added.length ||
      !found.every((activity) => canTeach(activity, user))
    ) {
      throw new BadRequestException('Some activities do not exist');
    }
    const now = new Date();
    const made = found.map(({ _id, title, type }) => ({
      activity: String(_id),
      title,
      type,
      assigned: now,
      gradable: false,
    }));
    // Those of before the dates were kept go on without one, unless they count.
    const old = await this.activitiesDB.findTitles(
      (gradable ?? []).filter(
        (activity) =>
          before.includes(activity) &&
          !assignments.some((a) => a.activity === activity),
      ),
    );
    const kept = [
      ...assignments,
      ...old.map(({ _id, title, type }) => ({
        activity: String(_id),
        title,
        type,
        assigned: null as unknown as Date,
        gradable: true,
      })),
    ].filter(({ activity }) => before.includes(activity));
    await this.classesDB.update(id, {
      activities,
      assignments: [...kept, ...made]
        .filter(({ activity }) => activities.includes(activity))
        .map((assignment) => ({
          ...assignment,
          gradable:
            gradable?.includes(assignment.activity) ?? assignment.gradable,
        })),
    });
    await this.activitiesDB.touch(added);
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

  /** The same answer for the classes of others and for those missing. */
  async findOwn(id: string, user: string): Promise<ClassDocument> {
    const found = await this.find(id);
    if (found.owner !== user) throw new NotFoundException('Class not found');
    return found;
  }

  private async find(id: string): Promise<ClassDocument> {
    const found = isMongoId(id) ? await this.classesDB.findById(id) : null;
    if (!found) throw new NotFoundException('Class not found');
    return found;
  }

  /** Only of the activities of the class, and since each one and each other came. */
  private async results(
    { activities, members, assignments = [] }: ClassDocument,
    users: string[],
  ): Promise<Result[]> {
    const joined = new Map(members.map((m) => [m.user, m.joined.getTime()]));
    const assigned = new Map(
      assignments.map((a) => [a.activity, a.assigned?.getTime() ?? 0]),
    );
    const results = await this.resultsDB.findByMembers(activities, users);
    return results.filter(
      ({ user, activity, played }) =>
        played.getTime() >= (joined.get(user) ?? Infinity) &&
        played.getTime() >= (assigned.get(activity) ?? 0),
    );
  }

  /** In the order of the class, without those that were deleted. */
  private async activities({
    activities,
    owner,
    assignments = [],
  }: ClassDocument) {
    const given = new Map(assignments.map((a) => [a.activity, a]));
    const found = await this.activitiesDB.findTitles(activities);
    const byId = new Map(found.map((a) => [String(a._id), a]));
    return activities.flatMap((id) => {
      const activity = byId.get(id);
      // Its author can have kept it for their own classes.
      if (!activity || !canTeach(activity, owner)) return [];
      const { assigned = null, gradable = false } = given.get(id) ?? {};
      const { title, type } = activity;
      return [{ activity: id, title, type, assigned, gradable }];
    });
  }

  private async aliases(ids: string[]): Promise<Map<string, string>> {
    const users = await this.usersDB.findAliases(ids);
    return new Map(users.map(({ _id, alias }) => [String(_id), alias]));
  }
}
