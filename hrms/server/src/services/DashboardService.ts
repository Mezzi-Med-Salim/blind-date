import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { AttendanceRepository } from '../repositories/AttendanceRepository';
import { LeaveRepository } from '../repositories/LeaveRepository';
import { JobPositionRepository } from '../repositories/JobPositionRepository';
import { DateUtils, Period, PeriodUtils } from '../utils/dates';

export interface KpiValue {
  value: number;
  previous: number;
  change: number;
}

export interface DepartmentSlice {
  name: string;
  count: number;
  percentage: number;
}

export interface TrendPoint {
  month: string;
  label: string;
  headcount: number;
}

export class DashboardService {
  static readonly TOP_DEPARTMENTS = 5;

  constructor(
    private readonly employees: EmployeeRepository,
    private readonly attendance: AttendanceRepository,
    private readonly leaves: LeaveRepository,
    private readonly positions: JobPositionRepository,
  ) {}

  async getStats(period: Period = 'month', now: Date = new Date()) {
    const today = DateUtils.startOfDay(now);
    const periodStart = PeriodUtils.start(period, now);

    const [
      totalEmployees,
      employeesAtStart,
      presentToday,
      previousAttendance,
      previousDays,
      onLeave,
      averageOnLeave,
      openPositions,
      openAtStart,
      departments,
      headcountTrend,
      recentEmployees,
      upcomingLeaves,
    ] = await Promise.all([
      this.employees.countActive(),
      this.employees.countActiveAt(DateUtils.endOfDay(periodStart)),
      this.attendance.countPresentOn(today),
      this.attendance.countByStatus(periodStart, DateUtils.addDays(today, -1)),
      this.attendance.countDistinctDays(periodStart, DateUtils.addDays(today, -1)),
      this.leaves.countOnLeaveAt(today),
      this.leaves.averageOnLeave(periodStart, DateUtils.addDays(today, -1)),
      this.positions.countOpen(),
      this.positions.countOpenAt(periodStart),
      this.employees.countByDepartment(),
      this.headcountTrend(6, now),
      this.employees.findRecent(5),
      this.leaves.findUpcoming(today, 5),
    ]);

    // Daily KPIs (present, on leave) are compared with their daily average over the previous period;
    // stock KPIs (headcount, open positions) with their value at the start of the period.
    const previousPresent =
      previousDays === 0 ? 0 : Math.round((previousAttendance.Present + previousAttendance.Late) / previousDays);

    return {
      period,
      generatedAt: now.toISOString(),
      totalEmployees: this.kpi(totalEmployees, employeesAtStart),
      presentToday: this.kpi(presentToday, previousPresent),
      onLeave: this.kpi(onLeave, Math.round(averageOnLeave)),
      openPositions: this.kpi(openPositions, openAtStart),
      employeesByDepartment: DashboardService.groupDepartments(departments),
      headcountTrend,
      recentEmployees,
      upcomingLeaves: upcomingLeaves.filter((l) => l.employee !== null),
    };
  }

  async headcountTrend(months: number, now: Date = new Date()): Promise<TrendPoint[]> {
    const points = await Promise.all(
      Array.from({ length: months }, (_, i) => months - 1 - i).map(async (offset) => {
        const monthStart = DateUtils.startOfMonth(DateUtils.addMonths(DateUtils.startOfMonth(now), -offset));
        const monthEnd = DateUtils.endOfMonth(monthStart);
        const at = monthEnd < now ? monthEnd : now;
        return {
          month: DateUtils.monthKey(monthStart),
          label: DateUtils.monthLabel(monthStart),
          headcount: await this.employees.countActiveAt(at),
        };
      }),
    );
    return points;
  }

  /** Keeps the largest departments and folds the rest into "Others". Percentages sum to 100. */
  static groupDepartments(rows: Array<{ department: string; count: number }>, top = DashboardService.TOP_DEPARTMENTS): DepartmentSlice[] {
    const sorted = [...rows].sort((a, b) => b.count - a.count);
    const total = sorted.reduce((sum, r) => sum + r.count, 0);
    if (total === 0) return [];
    const head = sorted.slice(0, top).map((r) => ({ name: r.department, count: r.count }));
    const restCount = sorted.slice(top).reduce((sum, r) => sum + r.count, 0);
    if (restCount > 0) head.push({ name: 'Others', count: restCount });

    // Largest-remainder rounding so the legend always adds up to 100%.
    const raw = head.map((s) => (s.count / total) * 100);
    const floored = raw.map(Math.floor);
    let remainder = 100 - floored.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
    for (const { i } of order) {
      if (remainder <= 0) break;
      floored[i] += 1;
      remainder -= 1;
    }
    return head.map((s, i) => ({ ...s, percentage: floored[i] }));
  }

  private kpi(value: number, previous: number): KpiValue {
    return { value, previous, change: PeriodUtils.percentChange(value, previous) };
  }
}
