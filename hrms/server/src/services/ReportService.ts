import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { AttendanceRepository } from '../repositories/AttendanceRepository';
import { LeaveRepository } from '../repositories/LeaveRepository';
import { DateUtils } from '../utils/dates';
import { DashboardService } from './DashboardService';

export class ReportService {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly attendance: AttendanceRepository,
    private readonly leaves: LeaveRepository,
  ) {}

  async overview(months = 12, now: Date = new Date()) {
    const span = Math.min(24, Math.max(3, months));
    const firstMonth = DateUtils.startOfMonth(DateUtils.addMonths(DateUtils.startOfMonth(now), -(span - 1)));
    const monthStarts = Array.from({ length: span }, (_, i) => DateUtils.addMonths(firstMonth, i));

    const headcount = await Promise.all(
      monthStarts.map(async (start) => {
        const end = DateUtils.endOfMonth(start);
        const at = end < now ? end : now;
        const [opening, closing, joins, exits] = await Promise.all([
          this.employees.countActiveAt(new Date(start.getTime() - 1)),
          this.employees.countActiveAt(at),
          this.employees.countJoinsBetween(start, at),
          this.employees.countExitsBetween(start, at),
        ]);
        const average = (opening + closing) / 2;
        return {
          month: DateUtils.monthKey(start),
          label: DateUtils.monthLabel(start),
          headcount: closing,
          joins,
          exits,
          turnoverRate: average === 0 ? 0 : Math.round((exits / average) * 1000) / 10,
        };
      }),
    );

    const [attendanceRows, leaveRows, departments] = await Promise.all([
      this.attendance.monthly(firstMonth, now),
      this.leaves.monthlyUsage(firstMonth, now),
      this.employees.countByDepartment(),
    ]);
    const attendanceMap = new Map(attendanceRows.map((r) => [r.month, r]));
    const leaveMap = new Map(leaveRows.map((r) => [r.month, r]));

    const attendance = monthStarts.map((start) => {
      const key = DateUtils.monthKey(start);
      const row = attendanceMap.get(key) ?? { Present: 0, Late: 0, Absent: 0 };
      const total = row.Present + row.Late + row.Absent;
      return {
        month: key,
        label: DateUtils.monthLabel(start),
        present: row.Present,
        late: row.Late,
        absent: row.Absent,
        rate: total === 0 ? 0 : Math.round(((row.Present + row.Late) / total) * 1000) / 10,
      };
    });

    const leaveUsage = monthStarts.map((start) => {
      const key = DateUtils.monthKey(start);
      const row = leaveMap.get(key) ?? { Annual: 0, Sick: 0, Personal: 0 };
      return { month: key, label: DateUtils.monthLabel(start), Annual: row.Annual, Sick: row.Sick, Personal: row.Personal };
    });

    const totals = {
      joins: headcount.reduce((s, h) => s + h.joins, 0),
      exits: headcount.reduce((s, h) => s + h.exits, 0),
      currentHeadcount: headcount[headcount.length - 1]?.headcount ?? 0,
      averageAttendanceRate:
        attendance.filter((a) => a.rate > 0).reduce((s, a, _i, arr) => s + a.rate / arr.length, 0),
      leaveDays: leaveUsage.reduce((s, l) => s + l.Annual + l.Sick + l.Personal, 0),
    };
    const avgHeadcount = headcount.reduce((s, h) => s + h.headcount, 0) / Math.max(1, headcount.length);
    return {
      months: span,
      headcount,
      attendance,
      leaveUsage,
      departments: DashboardService.groupDepartments(departments, 20),
      totals: {
        ...totals,
        averageAttendanceRate: Math.round(totals.averageAttendanceRate * 10) / 10,
        turnoverRate: avgHeadcount === 0 ? 0 : Math.round((totals.exits / avgHeadcount) * 1000) / 10,
      },
    };
  }
}
