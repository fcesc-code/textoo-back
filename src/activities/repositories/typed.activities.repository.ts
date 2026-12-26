import { BadRequestException } from '@nestjs/common';
import { Model } from 'mongoose';
import { ActivityType } from '../dtos/activity.interfaces';
import { activityProblem } from '../services/activity-problem';
import { SharedActivitiesService } from '../services/shared.activities.service';

/** What is the same for all the types. They share one collection. */
export abstract class TypedActivitiesRepository<Activity, Create, Update> {
  protected constructor(
    private type: ActivityType,
    private model: Model<any>,
    private activitiesService: SharedActivitiesService,
  ) {}

  async create(activity: Create & { author: string }): Promise<Activity> {
    const now = new Date();
    const document = new this.model({
      ...this.activitiesService.addId(activity),
      type: this.type,
      timestamps: { created: now, modified: now },
      plays: 0,
      lastUse: now,
    });
    return this.save(document);
  }

  /** Returns null when there is no activity of this type with this id. */
  async update(id: string, changes: Update & object): Promise<Activity | null> {
    // A field can be left out of the changes, but not emptied with a null.
    if (Object.values(changes).some((value) => value === null)) {
      throw new BadRequestException('Some values are not valid');
    }
    const document = await this.find(id);
    if (!document) return null;
    // The document only accepts the fields of the schema, never operators.
    document.set(changes);
    document.set('timestamps.modified', new Date());
    return this.save(document);
  }

  /** Returns null when there is no activity of this type with this id. */
  async delete(id: string): Promise<Activity | null> {
    const document = await this.find(id);
    if (!document) return null;
    await document.deleteOne();
    return document;
  }

  private async find(id: string) {
    const document = await this.model.findById(id).exec();
    return document?.type === this.type ? document : null;
  }

  private async save(document: any): Promise<Activity> {
    const problem = activityProblem(document);
    if (problem) throw new BadRequestException(problem);
    return document.save();
  }
}
