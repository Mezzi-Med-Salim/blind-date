import { BaseRepository } from './BaseRepository';
import { IPayroll, PayrollModel } from '../models';

export interface PayrollMonthSummary {
  month: string;
  count: number;
  base: number;
  allowances: number;
  deductions: number;
  net: number;
  paid: number;
}

export class PayrollRepository extends BaseRepository<IPayroll> {
  constructor() {
    super(PayrollModel);
  }

  async upsertMany(records: Omit<IPayroll, 'createdAt' | 'updatedAt'>[]): Promise<number> {
    if (records.length === 0) return 0;
    const result = await this.model.bulkWrite(
      records.map((r) => ({
        updateOne: {
          filter: { employee: r.employee, month: r.month },
          update: { $set: r },
          upsert: true,
        },
      })),
    );
    return result.upsertedCount + result.modifiedCount;
  }

  async findPaidEmployeeIds(month: string): Promise<string[]> {
    const ids = await this.model.distinct('employee', { month, status: 'Paid' }).exec();
    return ids.map((id) => id.toString());
  }

  async monthSummaries(): Promise<PayrollMonthSummary[]> {
    const rows = await this.model.aggregate<PayrollMonthSummary & { _id: string }>([
      {
        $group: {
          _id: '$month',
          count: { $sum: 1 },
          base: { $sum: '$base' },
          allowances: { $sum: '$allowances' },
          deductions: { $sum: '$deductions' },
          net: { $sum: '$net' },
          paid: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, 1, 0] } },
        },
      },
      { $sort: { _id: -1 } },
    ]);
    return rows.map(({ _id, ...rest }) => ({ ...rest, month: _id }));
  }
}
