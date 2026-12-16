import { HydratedDocument, Types } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { AttendanceModel, AttendanceStatus, IAttendance } from '../models';

export interface StatusCounts {
  Present: number;
  Absent: number;
  Late: number;
}

export interface EmployeeAttendanceSummary extends StatusCounts {
  employee: string;
}

export interface MonthlyAttendance extends StatusCounts {
  month: string;
}

const emptyCounts = (): StatusCounts => ({ Present: 0, Absent: 0, Late: 0 });

export class AttendanceRepository extends BaseRepository<IAttendance> {
  constructor() {
    super(AttendanceModel);
  }

  async findByDate(date: Date): Promise<HydratedDocument<IAttendance>[]> {
    return this.model.find({ date }).exec();
  }

  async findForEmployee(employeeId: string, start: Date, end: Date): Promise<HydratedDocument<IAttendance>[]> {
    return this.model
      .find({ employee: employeeId, date: { $gte: start, $lte: end } })
      .sort({ date: -1 })
      .exec();
  }

  async upsert(
    employeeId: string,
    date: Date,
    data: { status: AttendanceStatus; checkIn?: string; checkOut?: string },
  ): Promise<HydratedDocument<IAttendance>> {
    const doc = await this.model
      .findOneAndUpdate(
        { employee: employeeId, date },
        { $set: { ...data, employee: employeeId, date } },
        { new: true, upsert: true, runValidators: true },
      )
      .exec();
    return doc as HydratedDocument<IAttendance>;
  }

  async bulkUpsert(employeeIds: string[], date: Date, status: AttendanceStatus): Promise<number> {
    if (employeeIds.length === 0) return 0;
    const checkIn = status === 'Absent' ? '' : status === 'Late' ? '09:35' : '08:55';
    const checkOut = status === 'Absent' ? '' : '17:30';
    const result = await this.model.bulkWrite(
      employeeIds.map((id) => ({
        updateOne: {
          filter: { employee: new Types.ObjectId(id), date },
          update: { $set: { status, checkIn, checkOut } },
          upsert: true,
        },
      })),
    );
    return result.upsertedCount + result.modifiedCount;
  }

  async countByStatus(start: Date, end: Date): Promise<StatusCounts> {
    const rows = await this.model.aggregate<{ _id: AttendanceStatus; count: number }>([
      { $match: { date: { $gte: start, $lte: end } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const counts = emptyCounts();
    rows.forEach((r) => {
      counts[r._id] = r.count;
    });
    return counts;
  }

  /** Number of employees marked Present or Late on the given day. */
  async countPresentOn(date: Date): Promise<number> {
    return this.model.countDocuments({ date, status: { $in: ['Present', 'Late'] } }).exec();
  }

  async countDistinctDays(start: Date, end: Date): Promise<number> {
    const days = await this.model.distinct('date', { date: { $gte: start, $lte: end } }).exec();
    return days.length;
  }

  async summaryByEmployee(start: Date, end: Date): Promise<EmployeeAttendanceSummary[]> {
    const rows = await this.model.aggregate<{ _id: { employee: Types.ObjectId; status: AttendanceStatus }; count: number }>([
      { $match: { date: { $gte: start, $lte: end } } },
      { $group: { _id: { employee: '$employee', status: '$status' }, count: { $sum: 1 } } },
    ]);
    const map = new Map<string, EmployeeAttendanceSummary>();
    rows.forEach((r) => {
      const key = r._id.employee.toString();
      const entry = map.get(key) ?? { employee: key, ...emptyCounts() };
      entry[r._id.status] = r.count;
      map.set(key, entry);
    });
    return Array.from(map.values());
  }

  async monthly(start: Date, end: Date): Promise<MonthlyAttendance[]> {
    const rows = await this.model.aggregate<{ _id: { month: string; status: AttendanceStatus }; count: number }>([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { month: { $dateToString: { format: '%Y-%m', date: '$date' } }, status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);
    const map = new Map<string, MonthlyAttendance>();
    rows.forEach((r) => {
      const entry = map.get(r._id.month) ?? { month: r._id.month, ...emptyCounts() };
      entry[r._id.status] = r.count;
      map.set(r._id.month, entry);
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }

  async deleteForEmployee(employeeId: string): Promise<number> {
    return this.deleteMany({ employee: employeeId });
  }
}
