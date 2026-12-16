import { BaseRepository } from './BaseRepository';
import { IJobPosition, JobPositionModel } from '../models';

export class JobPositionRepository extends BaseRepository<IJobPosition> {
  constructor() {
    super(JobPositionModel);
  }

  async countOpen(): Promise<number> {
    return this.model.countDocuments({ status: 'Open' }).exec();
  }

  /** Positions that were open at a point in time (opened before it and not yet closed). */
  async countOpenAt(date: Date): Promise<number> {
    return this.model
      .countDocuments({
        openedAt: { $lte: date },
        $or: [{ closedAt: null }, { closedAt: { $gt: date } }],
        status: { $ne: 'On Hold' },
      })
      .exec();
  }
}
