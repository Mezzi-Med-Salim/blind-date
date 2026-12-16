import { AttendanceStatus } from '../models';
import { AttendanceRepository } from '../repositories/AttendanceRepository';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { LeaveRepository } from '../repositories/LeaveRepository';
import { DateUtils } from '../utils/dates';
import { NotFoundError, ValidationError } from '../utils/errors';

export type DailyStatus = AttendanceStatus | 'On Leave' | 'Unmarked';

export interface MarkAttendanceInput {
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn?: string;
  checkOut?: string;
}

const DEFAULT_TIMES: Record<AttendanceStatus, { checkIn: string; checkOut: string }> = {
  Present: { checkIn: '08:55', checkOut: '17:30' },
  Late: { checkIn: '09:35', checkOut: '17:45' },
  Absent: { checkIn: '', checkOut: '' },
};

export class AttendanceService {
  constructor(
    private readonly attendance: AttendanceRepository,
    private readonly employees: EmployeeRepository,
    private readonly leaves: LeaveRepository,
  ) {}

  private parseDay(date?: string): Date {
    const day = DateUtils.startOfDay(date ? new Date(date) : new Date());
    if (Number.isNaN(day.getTime())) throw new ValidationError('Invalid date');
    return day;
  }

  async getDaily(dateInput?: string, search?: string) {
    const date = this.parseDay(dateInput);
    const endOfDay = DateUtils.endOfDay(date);
    const [employees, records, leaves] = await Promise.all([
      this.employees.find(
        {
          joinDate: { $lte: endOfDay },
          $or: [{ exitDate: null }, { exitDate: { $gt: date } }],
        },
        { sort: { firstName: 1, lastName: 1 } },
      ),
      this.attendance.findByDate(date),
      this.leaves.findActiveOn(date),
    ]);
    const recordMap = new Map(records.map((r) => [r.employee.toString(), r]));
    const onLeave = new Set(
      leaves.map((l) => {
        const emp = l.employee as unknown as { _id?: { toString(): string } } | null;
        return emp?._id ? emp._id.toString() : String(l.employee);
      }),
    );

    const term = search?.toLowerCase().trim();
    const rows = employees
      .filter((e) => !term || `${e.firstName} ${e.lastName} ${e.department}`.toLowerCase().includes(term))
      .map((e) => {
        const record = recordMap.get(e.id);
        const status: DailyStatus = record ? record.status : onLeave.has(e.id) ? 'On Leave' : 'Unmarked';
        return {
          employee: e.toJSON(),
          status,
          checkIn: record?.checkIn ?? '',
          checkOut: record?.checkOut ?? '',
          recordId: record?.id ?? null,
        };
      });

    const summary = { Present: 0, Absent: 0, Late: 0, 'On Leave': 0, Unmarked: 0 } as Record<DailyStatus, number>;
    rows.forEach((r) => {
      summary[r.status] += 1;
    });
    return { date: date.toISOString().slice(0, 10), summary, rows };
  }

  async mark(input: MarkAttendanceInput) {
    const date = this.parseDay(input.date);
    if (date > DateUtils.endOfDay(new Date())) throw new ValidationError('Cannot mark attendance for a future date');
    const employee = await this.employees.findById(input.employeeId);
    if (!employee) throw new NotFoundError('Employee');
    const defaults = DEFAULT_TIMES[input.status];
    return this.attendance.upsert(input.employeeId, date, {
      status: input.status,
      checkIn: input.status === 'Absent' ? '' : input.checkIn || defaults.checkIn,
      checkOut: input.status === 'Absent' ? '' : input.checkOut || defaults.checkOut,
    });
  }

  async bulkMark(dateInput: string, status: AttendanceStatus, employeeIds: string[]) {
    const date = this.parseDay(dateInput);
    if (date > DateUtils.endOfDay(new Date())) throw new ValidationError('Cannot mark attendance for a future date');
    const updated = await this.attendance.bulkUpsert(employeeIds, date, status);
    return { updated };
  }

  async monthlySummary(monthKey?: string) {
    const monthStart = monthKey ? DateUtils.parseMonthKey(monthKey) : DateUtils.startOfMonth(new Date());
    if (Number.isNaN(monthStart.getTime())) throw new ValidationError('Invalid month');
    const today = DateUtils.endOfDay(new Date());
    const monthEnd = DateUtils.endOfMonth(monthStart);
    const rangeEnd = monthEnd < today ? monthEnd : today;
    const workingDays = monthStart > today ? 0 : DateUtils.workingDaysBetween(monthStart, rangeEnd);

    const [summaries, employees] = await Promise.all([
      this.attendance.summaryByEmployee(monthStart, rangeEnd),
      this.employees.find({
        joinDate: { $lte: rangeEnd },
        $or: [{ exitDate: null }, { exitDate: { $gte: monthStart } }],
      }, { sort: { firstName: 1 } }),
    ]);
    const map = new Map(summaries.map((s) => [s.employee, s]));
    const totals = { Present: 0, Absent: 0, Late: 0 };
    const rows = employees.map((e) => {
      const s = map.get(e.id) ?? { Present: 0, Absent: 0, Late: 0 };
      totals.Present += s.Present;
      totals.Absent += s.Absent;
      totals.Late += s.Late;
      const recorded = s.Present + s.Absent + s.Late;
      return {
        employee: e.toJSON(),
        Present: s.Present,
        Absent: s.Absent,
        Late: s.Late,
        rate: recorded === 0 ? 0 : Math.round(((s.Present + s.Late) / recorded) * 1000) / 10,
      };
    });
    const recordedTotal = totals.Present + totals.Absent + totals.Late;
    return {
      month: DateUtils.monthKey(monthStart),
      workingDays,
      totals,
      attendanceRate: recordedTotal === 0 ? 0 : Math.round(((totals.Present + totals.Late) / recordedTotal) * 1000) / 10,
      rows,
    };
  }

  async employeeHistory(employeeId: string, monthKey?: string) {
    const monthStart = monthKey ? DateUtils.parseMonthKey(monthKey) : DateUtils.startOfMonth(new Date());
    const records = await this.attendance.findForEmployee(employeeId, monthStart, DateUtils.endOfMonth(monthStart));
    const counts = { Present: 0, Absent: 0, Late: 0 };
    records.forEach((r) => {
      counts[r.status] += 1;
    });
    return { month: DateUtils.monthKey(monthStart), counts, records };
  }
}
