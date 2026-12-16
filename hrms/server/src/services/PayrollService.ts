import { FilterQuery, HydratedDocument, Types } from 'mongoose';
import { IPayroll, PayrollStatus } from '../models';
import { PayrollRepository } from '../repositories/PayrollRepository';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { AttendanceRepository } from '../repositories/AttendanceRepository';
import { PaginatedResult } from '../repositories/BaseRepository';
import { PayrollCalculator } from '../patterns/payroll';
import { NotificationService } from './NotificationService';
import { AuthUser } from '../types/auth';
import { DateUtils } from '../utils/dates';
import { NotFoundError, ValidationError } from '../utils/errors';
import { EmployeeService } from './EmployeeService';

export interface PayrollListQuery {
  month?: string;
  status?: PayrollStatus;
  search?: string;
  employee?: string;
  page?: number;
  limit?: number;
}

export interface RunPayrollResult {
  month: string;
  processed: number;
  skippedPaid: number;
  totalNet: number;
}

const MONTH_RX = /^\d{4}-(0[1-9]|1[0-2])$/;

export class PayrollService {
  constructor(
    private readonly payrolls: PayrollRepository,
    private readonly employees: EmployeeRepository,
    private readonly attendance: AttendanceRepository,
    private readonly calculator: PayrollCalculator,
    private readonly notifications: NotificationService,
  ) {}

  async list(query: PayrollListQuery, actor: AuthUser): Promise<PaginatedResult<HydratedDocument<IPayroll>>> {
    const filter: FilterQuery<IPayroll> = {};
    if (query.month) filter.month = query.month;
    if (query.status) filter.status = query.status;
    if (query.employee) filter.employee = query.employee;
    if (query.search) {
      const matches = await this.employees.find(EmployeeService.buildSearchFilter(query.search), { select: '_id' });
      filter.employee = { $in: matches.map((m) => m._id) };
    }
    if (actor.role === 'Employee') filter.employee = actor.employeeId ?? '000000000000000000000000';
    return this.payrolls.findAll({
      filter,
      page: query.page,
      limit: query.limit,
      sort: { month: -1, net: -1 },
      populate: 'employee',
    });
  }

  async months() {
    return this.payrolls.monthSummaries();
  }

  async getById(id: string, actor?: AuthUser): Promise<HydratedDocument<IPayroll>> {
    const payroll = await this.payrolls.findById(id, 'employee');
    if (!payroll) throw new NotFoundError('Payslip');
    if (actor?.role === 'Employee') {
      const emp = payroll.employee as unknown as { id?: string };
      if (emp?.id !== actor.employeeId) throw new NotFoundError('Payslip');
    }
    return payroll;
  }

  async run(month: string, now: Date = new Date()): Promise<RunPayrollResult> {
    if (!MONTH_RX.test(month)) throw new ValidationError('Month must be in YYYY-MM format');
    const monthStart = DateUtils.parseMonthKey(month);
    if (monthStart > now) throw new ValidationError('Cannot run payroll for a future month');

    const monthEnd = DateUtils.endOfMonth(monthStart);
    const today = DateUtils.endOfDay(now);
    const rangeEnd = monthEnd < today ? monthEnd : today;
    const workingDays = DateUtils.workingDaysBetween(monthStart, monthEnd);

    const [employees, attendance, paidIds] = await Promise.all([
      this.employees.find({
        joinDate: { $lte: monthEnd },
        $or: [{ exitDate: null }, { exitDate: { $gte: monthStart } }],
      }),
      this.attendance.summaryByEmployee(monthStart, rangeEnd),
      this.payrolls.findPaidEmployeeIds(month),
    ]);
    const attendanceMap = new Map(attendance.map((a) => [a.employee, a]));
    const paid = new Set(paidIds);

    const records = employees
      .filter((e) => !paid.has(e.id))
      .map((e) => {
        const a = attendanceMap.get(e.id);
        const result = this.calculator.calculate({
          monthlyBase: e.salary / 12,
          joinDate: e.joinDate,
          periodEnd: monthEnd,
          workingDays,
          absentDays: a?.Absent ?? 0,
          lateDays: a?.Late ?? 0,
        });
        return {
          employee: e._id as Types.ObjectId,
          month,
          ...result,
          status: 'Processed' as PayrollStatus,
          paidAt: null,
        };
      });

    await this.payrolls.upsertMany(records);
    const totalNet = Math.round(records.reduce((sum, r) => sum + r.net, 0) * 100) / 100;

    await this.notifications.notify({
      type: 'payroll.processed',
      title: 'Payroll processed',
      message: `Payroll for ${month} generated ${records.length} payslip(s), total net ${totalNet.toLocaleString('en-US')}.`,
      level: 'success',
      audience: ['Admin', 'HR'],
      link: '/payroll',
    });

    return { month, processed: records.length, skippedPaid: paid.size, totalNet };
  }

  async markPaid(id: string): Promise<HydratedDocument<IPayroll>> {
    const updated = await this.payrolls.update(id, { $set: { status: 'Paid', paidAt: new Date() } }, 'employee');
    if (!updated) throw new NotFoundError('Payslip');
    return updated;
  }

  async markMonthPaid(month: string): Promise<{ updated: number }> {
    if (!MONTH_RX.test(month)) throw new ValidationError('Month must be in YYYY-MM format');
    const updated = await this.payrolls.updateMany(
      { month, status: { $ne: 'Paid' } },
      { $set: { status: 'Paid', paidAt: new Date() } },
    );
    return { updated };
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.payrolls.delete(id);
    if (!deleted) throw new NotFoundError('Payslip');
  }
}
