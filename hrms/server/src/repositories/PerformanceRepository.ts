import { BaseRepository } from './BaseRepository';
import { IPerformanceReview, PerformanceReviewModel } from '../models';

export interface CycleSummary {
  cycle: string;
  count: number;
  averageRating: number;
}

export class PerformanceRepository extends BaseRepository<IPerformanceReview> {
  constructor() {
    super(PerformanceReviewModel);
  }

  async cycleSummaries(): Promise<CycleSummary[]> {
    const rows = await this.model.aggregate<{ _id: string; count: number; avg: number }>([
      { $group: { _id: '$cycle', count: { $sum: 1 }, avg: { $avg: '$rating' } } },
      { $sort: { _id: -1 } },
    ]);
    return rows.map((r) => ({ cycle: r._id, count: r.count, averageRating: Math.round(r.avg * 100) / 100 }));
  }

  async ratingDistribution(cycle?: string): Promise<Record<number, number>> {
    const rows = await this.model.aggregate<{ _id: number; count: number }>([
      { $match: cycle ? { cycle } : {} },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]);
    const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    rows.forEach((r) => {
      dist[r._id] = r.count;
    });
    return dist;
  }
}
