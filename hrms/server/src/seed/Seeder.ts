import { Types } from 'mongoose';
import { Container } from '../container';
import {
  AttendanceStatus,
  CandidateStage,
  DEFAULT_COMPANY,
  DEFAULT_LEAVE_TYPES,
  IAttendance,
  ICandidate,
  IEmployee,
  ILeave,
  INotification,
  IPerformanceReview,
  LeaveType,
} from '../models';
import { DateUtils } from '../utils/dates';
import { Logger } from '../utils/Logger';
import {
  CANDIDATE_NAMES,
  DEPARTMENT_PLAN,
  FEMALE_FIRST_NAMES,
  GOAL_POOL,
  LAST_NAMES,
  MALE_FIRST_NAMES,
  OPEN_POSITIONS,
  REVIEW_COMMENTS,
} from './data';

/** Deterministic PRNG (mulberry32) so every seed produces the same organisation. */
class Random {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }

  shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  weighted<T>(entries: Array<[T, number]>): T {
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let roll = this.next() * total;
    for (const [value, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return value;
    }
    return entries[entries.length - 1][0];
  }

  dateBetween(start: Date, end: Date): Date {
    if (end <= start) return DateUtils.startOfDay(start);
    return DateUtils.startOfDay(new Date(start.getTime() + this.next() * (end.getTime() - start.getTime())));
  }
}

interface SeedEmployee extends IEmployee {
  _id: Types.ObjectId;
}

export interface SeedSummary {
  employees: number;
  terminated: number;
  onLeave: number;
  openPositions: number;
  attendance: number;
  leaves: number;
  payrolls: number;
  reviews: number;
  candidates: number;
}

export class Seeder {
  static readonly ACTIVE_EMPLOYEES = 248;
  static readonly ON_LEAVE = 12;
  static readonly ABSENT_TODAY = 4;
  static readonly TERMINATED = 12;

  private readonly logger = new Logger('Seeder');
  private readonly rng = new Random(20261216);
  private readonly today: Date;

  constructor(
    private readonly container: Container,
    private readonly now: Date = new Date(),
  ) {
    this.today = DateUtils.startOfDay(now);
  }

  async run(): Promise<SeedSummary> {
    this.logger.info('Clearing collections...');
    await this.clear();

    await this.container.repositories.settings.create({
      key: 'global',
      company: DEFAULT_COMPANY,
      leaveTypes: DEFAULT_LEAVE_TYPES,
    });

    const { active, terminated } = this.buildEmployees();
    await this.container.repositories.employees.createMany([...active, ...terminated]);
    this.logger.info(`Employees: ${active.length} active, ${terminated.length} terminated`);

    await this.seedDepartments(active);
    const leaves = this.buildLeaves(active);
    await this.container.repositories.leaves.createMany(leaves);
    const onLeaveIds = new Set(
      leaves
        .filter((l) => l.status === 'Approved' && l.startDate <= this.today && l.endDate >= this.today)
        .map((l) => l.employee.toString()),
    );
    await this.container.repositories.employees.updateMany(
      { _id: { $in: Array.from(onLeaveIds) } },
      { $set: { status: 'On Leave' } },
    );

    const attendance = this.buildAttendance([...active, ...terminated], leaves);
    for (let i = 0; i < attendance.length; i += 5000) {
      await this.container.repositories.attendance.createMany(attendance.slice(i, i + 5000));
    }
    this.logger.info(`Attendance records: ${attendance.length}`);

    const payrolls = await this.seedPayroll();
    const reviews = this.buildReviews(active);
    await this.container.repositories.performance.createMany(reviews);
    const candidates = await this.seedRecruitment();
    await this.seedUsers(active, onLeaveIds);
    await this.seedNotifications(leaves, active);

    const summary: SeedSummary = {
      employees: active.length,
      terminated: terminated.length,
      onLeave: onLeaveIds.size,
      openPositions: OPEN_POSITIONS.length,
      attendance: attendance.length,
      leaves: leaves.length,
      payrolls,
      reviews: reviews.length,
      candidates,
    };
    this.logger.info(`Seed complete: ${JSON.stringify(summary)}`);
    return summary;
  }

  private async clear(): Promise<void> {
    const r = this.container.repositories;
    await Promise.all([
      r.users.deleteMany(),
      r.employees.deleteMany(),
      r.departments.deleteMany(),
      r.attendance.deleteMany(),
      r.leaves.deleteMany(),
      r.payrolls.deleteMany(),
      r.performance.deleteMany(),
      r.positions.deleteMany(),
      r.candidates.deleteMany(),
      r.notifications.deleteMany(),
      r.settings.deleteMany(),
    ]);
  }

  /** Join dates are spread over 3 years, with recent hiring shaping a 6-month growth trend. */
  private buildJoinDates(): Date[] {
    const monthStart = (offset: number) => DateUtils.addMonths(DateUtils.startOfMonth(this.today), offset);
    const monthEnd = (offset: number) => DateUtils.startOfDay(DateUtils.endOfMonth(monthStart(offset)));
    const oneMonthAgo = DateUtils.addMonths(this.today, -1);
    const clampEnd = (d: Date) => (d > this.today ? this.today : d);

    const buckets: Array<{ start: Date; end: Date; count: number }> = [
      { start: monthStart(-4), end: monthEnd(-4), count: 6 },
      { start: monthStart(-3), end: monthEnd(-3), count: 7 },
      { start: monthStart(-2), end: monthEnd(-2), count: 8 },
      { start: monthStart(-1), end: clampEnd(oneMonthAgo < monthEnd(-1) ? oneMonthAgo : monthEnd(-1)), count: 8 },
      { start: DateUtils.addDays(oneMonthAgo, 1), end: monthEnd(-1), count: 4 },
      { start: monthStart(0), end: this.today, count: 8 },
    ];
    const recentCount = buckets.reduce((s, b) => s + b.count, 0);
    const olderStart = DateUtils.addMonths(this.today, -36);
    const olderEnd = DateUtils.addDays(monthStart(-4), -1);

    const dates: Date[] = [];
    for (let i = 0; i < Seeder.ACTIVE_EMPLOYEES - recentCount; i += 1) dates.push(this.rng.dateBetween(olderStart, olderEnd));
    buckets.forEach((b) => {
      const start = b.start > b.end ? b.end : b.start;
      for (let i = 0; i < b.count; i += 1) dates.push(this.rng.dateBetween(start, clampEnd(b.end)));
    });
    return this.rng.shuffle(dates);
  }

  private buildEmployees(): { active: SeedEmployee[]; terminated: SeedEmployee[] } {
    const usedEmails = new Set<string>();
    const joinDates = this.buildJoinDates();
    const active: SeedEmployee[] = [];

    const makePerson = (department: (typeof DEPARTMENT_PLAN)[number], joinDate: Date, isManager: boolean): SeedEmployee => {
      const female = this.rng.next() < 0.5;
      const firstName = this.rng.pick(female ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES);
      const lastName = this.rng.pick(LAST_NAMES);
      let email = `${firstName}.${lastName}@acme.com`.toLowerCase();
      let n = 2;
      while (usedEmails.has(email)) {
        email = `${firstName}.${lastName}${n}@acme.com`.toLowerCase();
        n += 1;
      }
      usedEmails.add(email);
      const [min, max] = department.salary;
      const salary = isManager
        ? Math.round((max * (1 + this.rng.next() * 0.15)) / 500) * 500
        : Math.round((min + this.rng.next() * (max - min)) / 500) * 500;
      return {
        _id: new Types.ObjectId(),
        firstName,
        lastName,
        email,
        phone: `+1 (555) ${this.rng.int(200, 989)}-${String(this.rng.int(0, 9999)).padStart(4, '0')}`,
        department: department.name,
        position: isManager ? department.managerTitle : this.rng.pick(department.positions),
        joinDate,
        salary,
        status: 'Active',
        avatar: `https://randomuser.me/api/portraits/${female ? 'women' : 'men'}/${this.rng.int(1, 98)}.jpg`,
        exitDate: null,
      };
    };

    // Managers get the oldest join dates of their department.
    const sortedDates = [...joinDates].sort((a, b) => a.getTime() - b.getTime());
    const managerDates = sortedDates.slice(0, DEPARTMENT_PLAN.length);
    const otherDates = this.rng.shuffle(sortedDates.slice(DEPARTMENT_PLAN.length));
    let cursor = 0;
    DEPARTMENT_PLAN.forEach((dept, index) => {
      active.push(makePerson(dept, managerDates[index], true));
      for (let i = 1; i < dept.count; i += 1) {
        active.push(makePerson(dept, otherDates[cursor], false));
        cursor += 1;
      }
    });

    // Former employees who left 6-12 months ago (drives the turnover report).
    const terminated: SeedEmployee[] = [];
    const exitWindowStart = DateUtils.addMonths(this.today, -12);
    const exitWindowEnd = DateUtils.addDays(DateUtils.addMonths(DateUtils.startOfMonth(this.today), -5), -1);
    for (let i = 0; i < Seeder.TERMINATED; i += 1) {
      const dept = this.rng.pick(DEPARTMENT_PLAN.slice(0, 5));
      const joinDate = this.rng.dateBetween(DateUtils.addMonths(this.today, -36), DateUtils.addMonths(this.today, -18));
      const person = makePerson(dept, joinDate, false);
      person.status = 'Terminated';
      person.exitDate = this.rng.dateBetween(exitWindowStart, exitWindowEnd);
      terminated.push(person);
    }
    return { active, terminated };
  }

  private async seedDepartments(active: SeedEmployee[]): Promise<void> {
    const departments = DEPARTMENT_PLAN.map((plan) => {
      const manager = active.find((e) => e.department === plan.name && e.position === plan.managerTitle);
      return { name: plan.name, description: plan.description, manager: manager?._id ?? null };
    });
    await this.container.repositories.departments.createMany(departments);
  }

  private leave(employee: SeedEmployee, type: LeaveType, start: Date, end: Date, status: ILeave['status'], reason: string): ILeave & { _id: Types.ObjectId } {
    return {
      _id: new Types.ObjectId(),
      employee: employee._id,
      type,
      startDate: start,
      endDate: end,
      days: Math.max(1, DateUtils.workingDaysBetween(start, end)),
      status,
      reason,
      reviewedAt: status === 'Pending' ? null : DateUtils.addDays(start, -3),
    };
  }

  private nextWorkingDay(date: Date): Date {
    let d = DateUtils.startOfDay(date);
    while (DateUtils.isWeekend(d)) d = DateUtils.addDays(d, 1);
    return d;
  }

  private spanWorkingDays(start: Date, workingDays: number): Date {
    let d = this.nextWorkingDay(start);
    let remaining = workingDays - 1;
    while (remaining > 0) {
      d = DateUtils.addDays(d, 1);
      if (!DateUtils.isWeekend(d)) remaining -= 1;
    }
    return d;
  }

  private buildLeaves(active: SeedEmployee[]): Array<ILeave & { _id: Types.ObjectId }> {
    const leaves: Array<ILeave & { _id: Types.ObjectId }> = [];
    const established = active.filter((e) => e.joinDate < DateUtils.addMonths(this.today, -2));
    const shuffled = this.rng.shuffle(established);
    const reasons: Record<LeaveType, string[]> = {
      Annual: ['Family vacation', 'Holiday trip', 'Visiting family abroad', 'Rest and recharge'],
      Sick: ['Flu', 'Medical appointment', 'Recovering from surgery', 'Migraine'],
      Personal: ['Moving house', 'Family event', 'Personal errands', 'Wedding'],
    };
    const typeFor = (): LeaveType => this.rng.weighted<LeaveType>([['Annual', 6], ['Sick', 3], ['Personal', 2]]);

    // 1) Exactly 12 employees currently on approved leave (covering today).
    const currentlyOff = shuffled.slice(0, Seeder.ON_LEAVE);
    currentlyOff.forEach((emp) => {
      const type = typeFor();
      const start = DateUtils.addDays(this.today, -this.rng.int(0, 3));
      const end = DateUtils.addDays(this.today, this.rng.int(1, 8));
      leaves.push(this.leave(emp, type, start, end, 'Approved', this.rng.pick(reasons[type])));
    });

    // 2) Upcoming leaves (approved and pending) in the next weeks.
    const upcomingPool = shuffled.slice(Seeder.ON_LEAVE, Seeder.ON_LEAVE + 16);
    upcomingPool.forEach((emp, i) => {
      const type = typeFor();
      const start = this.nextWorkingDay(DateUtils.addDays(this.today, this.rng.int(1, 28)));
      const end = this.spanWorkingDays(start, type === 'Annual' ? this.rng.int(2, 7) : this.rng.int(1, 2));
      leaves.push(this.leave(emp, type, start, end, i % 3 === 0 ? 'Pending' : 'Approved', this.rng.pick(reasons[type])));
    });

    // 3) History over the last 12 months (also feeds balances and leave-usage reports).
    //    Each person's tenure in the window is split into slots with one leave per slot,
    //    averaging ~14 days off per year and capped so balances stay within entitlement.
    const historyStart = DateUtils.addMonths(this.today, -12);
    const historyEnd = DateUtils.addDays(this.today, -1);
    const yearStart = new Date(Date.UTC(this.today.getUTCFullYear(), 0, 1));
    const caps: Record<LeaveType, number> = { Annual: 16, Sick: 8, Personal: 4 };
    const taken = new Map<string, Array<[number, number]>>();
    leaves.forEach((l) => {
      const list = taken.get(l.employee.toString()) ?? [];
      list.push([l.startDate.getTime(), l.endDate.getTime()]);
      taken.set(l.employee.toString(), list);
    });
    const overlaps = (id: string, start: Date, end: Date) =>
      (taken.get(id) ?? []).some(([s, e]) => start.getTime() <= e + 86400000 && end.getTime() >= s - 86400000);

    active.forEach((emp) => {
      const id = emp._id.toString();
      const from = emp.joinDate > historyStart ? emp.joinDate : historyStart;
      const spanDays = Math.floor((historyEnd.getTime() - from.getTime()) / 86400000);
      const count = Math.round((this.rng.int(4, 7) * spanDays) / 365);
      if (count === 0) return;
      const slot = spanDays / count;
      const usedThisYear: Record<LeaveType, number> = { Annual: 0, Sick: 0, Personal: 0 };
      for (let i = 0; i < count; i += 1) {
        const type = typeFor();
        const length = type === 'Annual' ? this.rng.int(3, 7) : type === 'Sick' ? this.rng.int(1, 3) : this.rng.int(1, 2);
        const start = this.nextWorkingDay(DateUtils.addDays(from, Math.floor(slot * i + this.rng.next() * slot * 0.85)));
        const end = this.spanWorkingDays(start, length);
        if (end > historyEnd || overlaps(id, start, end)) continue;
        const status = this.rng.next() < 0.93 ? 'Approved' : 'Rejected';
        if (status === 'Approved' && start >= yearStart) {
          if (usedThisYear[type] + length > caps[type]) continue;
          usedThisYear[type] += length;
        }
        leaves.push(this.leave(emp, type, start, end, status, this.rng.pick(reasons[type])));
        const list = taken.get(id) ?? [];
        list.push([start.getTime(), end.getTime()]);
        taken.set(id, list);
      }
    });

    // A few pending requests created recently for the approval queue.
    shuffled.slice(Seeder.ON_LEAVE + 16, Seeder.ON_LEAVE + 22).forEach((emp) => {
      const type = typeFor();
      const start = this.nextWorkingDay(DateUtils.addDays(this.today, this.rng.int(10, 45)));
      leaves.push(this.leave(emp, type, start, this.spanWorkingDays(start, this.rng.int(1, 4)), 'Pending', this.rng.pick(reasons[type])));
    });
    return leaves;
  }

  private buildAttendance(employees: SeedEmployee[], leaves: ILeave[]): IAttendance[] {
    const approved = leaves.filter((l) => l.status === 'Approved');
    const leaveDays = new Map<string, Array<[number, number]>>();
    approved.forEach((l) => {
      const key = l.employee.toString();
      const list = leaveDays.get(key) ?? [];
      list.push([l.startDate.getTime(), l.endDate.getTime()]);
      leaveDays.set(key, list);
    });
    const isOnLeave = (id: string, day: Date) =>
      (leaveDays.get(id) ?? []).some(([s, e]) => day.getTime() >= s && day.getTime() <= e);

    const records: IAttendance[] = [];
    const statusFor = (): AttendanceStatus =>
      this.rng.weighted<AttendanceStatus>([['Present', 91], ['Late', 5], ['Absent', 4]]);
    const timesFor = (status: AttendanceStatus) =>
      status === 'Absent'
        ? { checkIn: '', checkOut: '' }
        : {
            checkIn: status === 'Late' ? `09:${String(this.rng.int(16, 55)).padStart(2, '0')}` : `08:${String(this.rng.int(30, 59)).padStart(2, '0')}`,
            checkOut: `${this.rng.int(17, 18)}:${String(this.rng.int(0, 59)).padStart(2, '0')}`,
          };

    const start = DateUtils.addMonths(this.today, -6);
    for (let day = start; day < this.today; day = DateUtils.addDays(day, 1)) {
      if (DateUtils.isWeekend(day)) continue;
      employees.forEach((e) => {
        if (e.joinDate > day) return;
        if (e.exitDate && e.exitDate <= day) return;
        if (isOnLeave(e._id.toString(), day)) return;
        const status = statusFor();
        records.push({ employee: e._id, date: day, status, ...timesFor(status) });
      });
    }

    // Today: everyone who is not on leave is checked in except a handful of absences.
    const presentCandidates = employees.filter(
      (e) => !e.exitDate && e.joinDate <= this.today && !isOnLeave(e._id.toString(), this.today),
    );
    const absent = new Set(this.rng.shuffle(presentCandidates).slice(0, Seeder.ABSENT_TODAY).map((e) => e._id.toString()));
    presentCandidates.forEach((e) => {
      const status: AttendanceStatus = absent.has(e._id.toString()) ? 'Absent' : this.rng.next() < 0.06 ? 'Late' : 'Present';
      records.push({ employee: e._id, date: this.today, status, ...timesFor(status) });
    });
    return records;
  }

  private async seedPayroll(): Promise<number> {
    let total = 0;
    for (const offset of [-3, -2, -1]) {
      const month = DateUtils.monthKey(DateUtils.addMonths(DateUtils.startOfMonth(this.today), offset));
      const result = await this.container.services.payroll.run(month, this.now);
      await this.container.services.payroll.markMonthPaid(month);
      total += result.processed;
    }
    this.logger.info(`Payslips: ${total}`);
    return total;
  }

  private buildReviews(active: SeedEmployee[]): IPerformanceReview[] {
    const year = this.today.getUTCFullYear();
    const inSecondHalf = this.today.getUTCMonth() >= 6;
    const cycles = inSecondHalf
      ? [
          { name: `${year - 1} H2`, cutoff: new Date(Date.UTC(year - 1, 6, 1)), coverage: 1 },
          { name: `${year} H1`, cutoff: new Date(Date.UTC(year, 0, 1)), coverage: 1 },
          { name: `${year} H2`, cutoff: new Date(Date.UTC(year, 6, 1)), coverage: 0.55 },
        ]
      : [
          { name: `${year - 1} H1`, cutoff: new Date(Date.UTC(year - 1, 0, 1)), coverage: 1 },
          { name: `${year - 1} H2`, cutoff: new Date(Date.UTC(year - 1, 6, 1)), coverage: 1 },
          { name: `${year} H1`, cutoff: new Date(Date.UTC(year, 0, 1)), coverage: 0.55 },
        ];
    const reviews: IPerformanceReview[] = [];
    cycles.forEach((cycle, index) => {
      const current = index === cycles.length - 1;
      active
        .filter((e) => e.joinDate < cycle.cutoff)
        .forEach((e) => {
          if (this.rng.next() > cycle.coverage) return;
          const rating = this.rng.weighted<number>([[1, 3], [2, 10], [3, 40], [4, 35], [5, 12]]);
          const goals = this.rng
            .shuffle(GOAL_POOL)
            .slice(0, this.rng.int(2, 4))
            .map((title) => ({ title, completed: current ? this.rng.next() < 0.4 : this.rng.next() < 0.75 }));
          reviews.push({ employee: e._id, cycle: cycle.name, rating, goals, comments: this.rng.pick(REVIEW_COMMENTS[rating]) });
        });
    });
    this.logger.info(`Performance reviews: ${reviews.length}`);
    return reviews;
  }

  private async seedRecruitment(): Promise<number> {
    const r = this.container.repositories;
    const positions = OPEN_POSITIONS.map((p) => ({
      _id: new Types.ObjectId(),
      title: p.title,
      department: p.department,
      location: p.location,
      employmentType: p.employmentType,
      status: 'Open' as const,
      description: `We are looking for a ${p.title} to join our ${p.department} team.`,
      openedAt: DateUtils.addDays(this.today, -p.daysAgo),
      closedAt: null,
    }));
    const closed = [
      { title: 'Data Analyst', department: 'Technology', openedDaysAgo: 75, closedDaysAgo: 12 },
      { title: 'Sales Development Rep', department: 'Sales', openedDaysAgo: 160, closedDaysAgo: 95 },
      { title: 'Legal Counsel', department: 'Legal', openedDaysAgo: 210, closedDaysAgo: 130 },
    ].map((p) => ({
      _id: new Types.ObjectId(),
      title: p.title,
      department: p.department,
      location: 'Hybrid',
      employmentType: 'Full-time',
      status: 'Closed' as const,
      description: `Hiring for ${p.title} has been completed.`,
      openedAt: DateUtils.addDays(this.today, -p.openedDaysAgo),
      closedAt: DateUtils.addDays(this.today, -p.closedDaysAgo),
    }));
    const onHold = {
      _id: new Types.ObjectId(),
      title: 'Office Manager',
      department: 'Operations',
      location: 'San Francisco, CA',
      employmentType: 'Full-time',
      status: 'On Hold' as const,
      description: 'Paused until next budget cycle.',
      openedAt: DateUtils.addDays(this.today, -40),
      closedAt: null,
    };
    await r.positions.createMany([...positions, ...closed, onHold]);

    const stages: CandidateStage[] = ['Applied', 'Screening', 'Interview', 'Offer'];
    const candidates: ICandidate[] = [];
    const names = this.rng.shuffle(CANDIDATE_NAMES);
    names.forEach((name, i) => {
      const position = i < 32 ? positions[i % positions.length] : closed[i % closed.length];
      const stage: CandidateStage =
        i < 32 ? this.rng.weighted<CandidateStage>(stages.map((s, idx) => [s, 4 - idx])) : 'Hired';
      candidates.push({
        name,
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@mail.com`,
        phone: `+1 (555) ${this.rng.int(200, 989)}-${String(this.rng.int(0, 9999)).padStart(4, '0')}`,
        position: position._id,
        stage,
        rating: this.rng.int(2, 5),
        notes: stage === 'Interview' ? 'Strong technical interview, schedule panel.' : '',
      });
    });
    await r.candidates.createMany(candidates);
    this.logger.info(`Positions: ${positions.length} open, candidates: ${candidates.length}`);
    return candidates.length;
  }

  private async seedUsers(active: SeedEmployee[], onLeave: Set<string>): Promise<void> {
    const r = this.container.repositories;
    const hrEmployee = active.find((e) => e.department === 'HR' && e.position === 'HR Director');
    const employee = active.find(
      (e) => e.department === 'Technology' && e.position === 'Senior Software Engineer' && !onLeave.has(e._id.toString()) && e.joinDate < DateUtils.addMonths(this.today, -12),
    );
    if (hrEmployee) await r.employees.update(hrEmployee._id.toString(), { $set: { email: 'hr@hrms.com' } });
    if (employee) await r.employees.update(employee._id.toString(), { $set: { email: 'employee@hrms.com' } });

    const users = [
      { name: 'HR Admin', email: 'admin@hrms.com', password: 'Admin123!', role: 'Admin' as const, employeeRef: null },
      {
        name: hrEmployee ? `${hrEmployee.firstName} ${hrEmployee.lastName}` : 'HR Manager',
        email: 'hr@hrms.com',
        password: 'Hr123456!',
        role: 'HR' as const,
        employeeRef: hrEmployee?._id ?? null,
      },
      {
        name: employee ? `${employee.firstName} ${employee.lastName}` : 'Employee',
        email: 'employee@hrms.com',
        password: 'Employee123!',
        role: 'Employee' as const,
        employeeRef: employee?._id ?? null,
      },
    ];
    for (const user of users) {
      await r.users.create({ ...user, password: await this.container.hasher.hash(user.password) });
    }
    this.logger.info('Users: admin@hrms.com / Admin123!, hr@hrms.com / Hr123456!, employee@hrms.com / Employee123!');
  }

  private async seedNotifications(leaves: ILeave[], active: SeedEmployee[]): Promise<void> {
    const byId = new Map(active.map((e) => [e._id.toString(), e]));
    const pending = leaves.filter((l) => l.status === 'Pending').slice(0, 4);
    const notifications: INotification[] = pending.map((l) => {
      const e = byId.get(l.employee.toString());
      return {
        title: 'New leave request',
        message: `${e?.firstName} ${e?.lastName} requested ${l.days} day(s) of ${l.type} leave.`,
        type: 'info',
        audience: ['Admin', 'HR'],
        link: '/leaves',
        read: false,
      };
    });
    const newest = [...active].sort((a, b) => b.joinDate.getTime() - a.joinDate.getTime())[0];
    if (newest) {
      notifications.push({
        title: 'New employee added',
        message: `${newest.firstName} ${newest.lastName} joined ${newest.department} as ${newest.position}.`,
        type: 'success',
        audience: ['Admin', 'HR'],
        link: '/employees',
        read: false,
      });
    }
    await this.container.repositories.notifications.createMany(notifications);
  }
}
