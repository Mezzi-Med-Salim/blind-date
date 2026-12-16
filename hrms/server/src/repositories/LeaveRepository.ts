import { HydratedDocument, Types } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { ILeave, LeaveModel, LeaveType } from '../models';
import { DateUtils } from '../utils/dates';

export interface LeaveUsage {
  employee: string;
  type: LeaveType;
  days: number;
}

export interface MonthlyLeaveUsage {
  month: string;
  Annual: number;
  Sick: number;
  Personal: number;
}

export class LeaveRepository extends BaseRepository<ILeave> {
  constructor() {
    super(LeaveModel);
  }

  /** Approved leaves that cover the given day. */
  async findActiveOn(date: Date): Promise<HydratedDocument<ILeave>[]> {
    return this.model
      .find({ status: 'Approved', startDate: { $lte: date }, endDate: { $gte: date } })
      .populate('employee')
      .exec();
  }

  async countOnLeaveAt(date: Date): Promise<number> {
    const ids = await this.model
      .distinct('employee', { status: 'Approved', startDate: { $lte: date }, endDate: { $gte: date } })
      .exec();
    return ids.length;
  }

  /** Average number of people on approved leave per working day in [start, end]. */
  async averageOnLeave(start: Date, end: Date): Promise<number> {
    const leaves = await this.model
      .find({ status: 'Approved', startDate: { $lte: end }, endDate: { $gte: start } })
      .select('startDate endDate')
      .exec();
    const workingDays = DateUtils.workingDaysBetween(start, end);
    if (workingDays === 0) return 0;
    const leaveDays = leaves.reduce((sum, l) => {
      const from = l.startDate > start ? l.startDate : start;
      const to = l.endDate < end ? l.endDate : end;
      return sum + DateUtils.workingDaysBetween(from, to);
    }, 0);
    return leaveDays / workingDays;
  }

  async findUpcoming(from: Date, limit: number): Promise<HydratedDocument<ILeave>[]> {
    return this.model
      .find({ status: { $in: ['Approved', 'Pending'] }, startDate: { $gte: from } })
      .sort({ startDate: 1 })
      .limit(limit)
      .populate('employee')
      .exec();
  }

  async findOverlapping(employeeId: string, start: Date, end: Date, excludeId?: string): Promise<HydratedDocument<ILeave> | null> {
    const filter: Record<string, unknown> = {
      employee: employeeId,
      status: { $in: ['Pending', 'Approved'] },
      startDate: { $lte: end },
      endDate: { $gte: start },
    };
    if (excludeId) filter._id = { $ne: excludeId };
    return this.model.findOne(filter).exec();
  }

  async usedDays(start: Date, end: Date, employeeId?: string): Promise<LeaveUsage[]> {
    const match: Record<string, unknown> = { status: 'Approved', startDate: { $gte: start, $lte: end } };
    if (employeeId) match.employee = new Types.ObjectId(employeeId);
    const rows = await this.model.aggregate<{ _id: { employee: Types.ObjectId; type: LeaveType }; days: number }>([
      { $match: match },
      { $group: { _id: { employee: '$employee', type: '$type' }, days: { $sum: '$days' } } },
    ]);
    return rows.map((r) => ({ employee: r._id.employee.toString(), type: r._id.type, days: r.days }));
  }

  async monthlyUsage(start: Date, end: Date): Promise<MonthlyLeaveUsage[]> {
    const rows = await this.model.aggregate<{ _id: { month: string; type: LeaveType }; days: number }>([
      { $match: { status: 'Approved', startDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { month: { $dateToString: { format: '%Y-%m', date: '$startDate' } }, type: '$type' },
          days: { $sum: '$days' },
        },
      },
    ]);
    const map = new Map<string, MonthlyLeaveUsage>();
    rows.forEach((r) => {
      const entry = map.get(r._id.month) ?? { month: r._id.month, Annual: 0, Sick: 0, Personal: 0 };
      entry[r._id.type] = r.days;
      map.set(r._id.month, entry);
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }
}
