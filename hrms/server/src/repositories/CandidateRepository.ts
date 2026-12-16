import { Types } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { CandidateModel, ICandidate } from '../models';

export class CandidateRepository extends BaseRepository<ICandidate> {
  constructor() {
    super(CandidateModel);
  }

  async countByPosition(): Promise<Record<string, number>> {
    const rows = await this.model.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $group: { _id: '$position', count: { $sum: 1 } } },
    ]);
    return Object.fromEntries(rows.map((r) => [r._id.toString(), r.count]));
  }
}
