import { FilterQuery, HydratedDocument } from 'mongoose';
import { IGoal, IPerformanceReview } from '../models';
import { PerformanceRepository } from '../repositories/PerformanceRepository';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { PaginatedResult } from '../repositories/BaseRepository';
import { AuthUser } from '../types/auth';
import { ConflictError, NotFoundError } from '../utils/errors';

export interface ReviewInput {
  employeeId: string;
  cycle: string;
  rating: number;
  goals?: IGoal[];
  comments?: string;
}

export interface ReviewListQuery {
  cycle?: string;
  employee?: string;
  minRating?: number;
  page?: number;
  limit?: number;
}

export class PerformanceService {
  constructor(
    private readonly reviews: PerformanceRepository,
    private readonly employees: EmployeeRepository,
  ) {}

  async list(query: ReviewListQuery, actor: AuthUser): Promise<PaginatedResult<HydratedDocument<IPerformanceReview>>> {
    const filter: FilterQuery<IPerformanceReview> = {};
    if (query.cycle) filter.cycle = query.cycle;
    if (query.employee) filter.employee = query.employee;
    if (query.minRating) filter.rating = { $gte: query.minRating };
    if (actor.role === 'Employee') filter.employee = actor.employeeId ?? '000000000000000000000000';
    return this.reviews.findAll({
      filter,
      page: query.page,
      limit: query.limit,
      sort: { cycle: -1, rating: -1 },
      populate: 'employee',
    });
  }

  async cycles() {
    const summaries = await this.reviews.cycleSummaries();
    const latest = summaries[0]?.cycle;
    const distribution = await this.reviews.ratingDistribution(latest);
    return { cycles: summaries, latest: latest ?? null, distribution };
  }

  async getById(id: string): Promise<HydratedDocument<IPerformanceReview>> {
    const review = await this.reviews.findById(id, 'employee');
    if (!review) throw new NotFoundError('Performance review');
    return review;
  }

  async create(input: ReviewInput): Promise<HydratedDocument<IPerformanceReview>> {
    const employee = await this.employees.findById(input.employeeId);
    if (!employee) throw new NotFoundError('Employee');
    if (await this.reviews.exists({ employee: input.employeeId, cycle: input.cycle })) {
      throw new ConflictError(`A review for ${input.cycle} already exists for this employee`);
    }
    const review = await this.reviews.create({
      employee: employee._id,
      cycle: input.cycle,
      rating: input.rating,
      goals: input.goals ?? [],
      comments: input.comments ?? '',
    });
    return this.getById(review.id);
  }

  async update(id: string, input: Partial<Omit<ReviewInput, 'employeeId'>>): Promise<HydratedDocument<IPerformanceReview>> {
    const current = await this.getById(id);
    if (input.cycle && input.cycle !== current.cycle) {
      const employeeId = (current.employee as unknown as { id: string }).id;
      if (await this.reviews.exists({ employee: employeeId, cycle: input.cycle, _id: { $ne: id } })) {
        throw new ConflictError(`A review for ${input.cycle} already exists for this employee`);
      }
    }
    const updated = await this.reviews.update(id, { $set: input }, 'employee');
    if (!updated) throw new NotFoundError('Performance review');
    return updated;
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.reviews.delete(id);
    if (!deleted) throw new NotFoundError('Performance review');
  }
}
