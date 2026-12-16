import { FilterQuery, HydratedDocument } from 'mongoose';
import { ILeave, LEAVE_TYPES, LeaveStatus, LeaveType } from '../models';
import { LeaveRepository } from '../repositories/LeaveRepository';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { SettingsRepository } from '../repositories/SettingsRepository';
import { PaginatedResult } from '../repositories/BaseRepository';
import { NotificationService } from './NotificationService';
import { AuthUser } from '../types/auth';
import { DateUtils } from '../utils/dates';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';

export interface LeaveInput {
  employeeId: string;
  type: LeaveType;
  startDate: string | Date;
  endDate: string | Date;
  reason?: string;
}

export interface LeaveListQuery {
  page?: number;
  limit?: number;
  status?: LeaveStatus;
  type?: LeaveType;
  employee?: string;
}

export type LeaveBalance = Record<LeaveType, { entitled: number; used: number; remaining: number }>;

const POPULATE = 'employee';

export class LeaveService {
  constructor(
    private readonly leaves: LeaveRepository,
    private readonly employees: EmployeeRepository,
    private readonly settings: SettingsRepository,
    private readonly notifications: NotificationService,
  ) {}

  async list(query: LeaveListQuery, actor: AuthUser): Promise<PaginatedResult<HydratedDocument<ILeave>>> {
    const filter: FilterQuery<ILeave> = {};
    if (query.status) filter.status = query.status;
    if (query.type) filter.type = query.type;
    if (query.employee) filter.employee = query.employee;
    if (actor.role === 'Employee') filter.employee = actor.employeeId ?? '000000000000000000000000';
    return this.leaves.findAll({ filter, page: query.page, limit: query.limit, sort: { createdAt: -1 }, populate: POPULATE });
  }

  async getById(id: string): Promise<HydratedDocument<ILeave>> {
    const leave = await this.leaves.findById(id, POPULATE);
    if (!leave) throw new NotFoundError('Leave request');
    return leave;
  }

  async create(input: LeaveInput, actor: AuthUser): Promise<HydratedDocument<ILeave>> {
    const employeeId = actor.role === 'Employee' ? actor.employeeId : input.employeeId;
    if (!employeeId) throw new ValidationError('Your account is not linked to an employee profile');
    const employee = await this.employees.findById(employeeId);
    if (!employee) throw new NotFoundError('Employee');

    const start = DateUtils.startOfDay(input.startDate);
    const end = DateUtils.startOfDay(input.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new ValidationError('Invalid dates');
    if (end < start) throw new ValidationError('End date must be on or after start date');
    const days = DateUtils.workingDaysBetween(start, end);
    if (days === 0) throw new ValidationError('The selected range contains no working days');

    if (await this.leaves.findOverlapping(employeeId, start, end)) {
      throw new ValidationError('This request overlaps an existing leave request');
    }
    const balance = await this.balanceFor(employeeId);
    if (balance[input.type].remaining < days) {
      throw new ValidationError(
        `Insufficient ${input.type} leave balance: ${balance[input.type].remaining} day(s) remaining, ${days} requested`,
      );
    }

    const leave = await this.leaves.create({
      employee: employee._id,
      type: input.type,
      startDate: start,
      endDate: end,
      days,
      reason: input.reason ?? '',
      status: 'Pending',
    });
    await this.notifications.notify({
      type: 'leave.requested',
      title: 'New leave request',
      message: `${employee.firstName} ${employee.lastName} requested ${days} day(s) of ${input.type} leave.`,
      level: 'info',
      audience: ['Admin', 'HR'],
      link: '/leaves',
    });
    return this.getById(leave.id);
  }

  async approve(id: string, reviewer: AuthUser): Promise<HydratedDocument<ILeave>> {
    return this.review(id, 'Approved', reviewer);
  }

  async reject(id: string, reviewer: AuthUser): Promise<HydratedDocument<ILeave>> {
    return this.review(id, 'Rejected', reviewer);
  }

  async delete(id: string, actor: AuthUser): Promise<void> {
    const leave = await this.leaves.findById(id);
    if (!leave) throw new NotFoundError('Leave request');
    if (actor.role === 'Employee') {
      if (leave.employee.toString() !== actor.employeeId) throw new ForbiddenError();
      if (leave.status !== 'Pending') throw new ValidationError('Only pending requests can be cancelled');
    }
    await this.leaves.delete(id);
    await this.syncEmployeeStatus(leave.employee.toString());
  }

  async balanceFor(employeeId: string, year = new Date().getUTCFullYear()): Promise<LeaveBalance> {
    const [settings, usage] = await Promise.all([
      this.settings.getOrCreate(),
      this.leaves.usedDays(new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year, 11, 31, 23, 59, 59)), employeeId),
    ]);
    return this.buildBalance(settings.leaveTypes, usage.filter((u) => u.employee === employeeId));
  }

  async balances(search?: string, year = new Date().getUTCFullYear()) {
    const [settings, usage, employees] = await Promise.all([
      this.settings.getOrCreate(),
      this.leaves.usedDays(new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year, 11, 31, 23, 59, 59))),
      this.employees.findActive(),
    ]);
    const term = search?.toLowerCase().trim();
    return employees
      .filter((e) => !term || `${e.firstName} ${e.lastName} ${e.department}`.toLowerCase().includes(term))
      .map((e) => ({
        employee: e.toJSON(),
        balance: this.buildBalance(settings.leaveTypes, usage.filter((u) => u.employee === e.id)),
      }));
  }

  /** Keeps Employee.status in line with approved leaves covering today. */
  async syncEmployeeStatus(employeeId: string): Promise<void> {
    const employee = await this.employees.findById(employeeId);
    if (!employee || employee.status === 'Terminated' || employee.status === 'Inactive') return;
    const today = DateUtils.startOfDay();
    const active = await this.leaves.count({
      employee: employeeId,
      status: 'Approved',
      startDate: { $lte: today },
      endDate: { $gte: today },
    });
    const status = active > 0 ? 'On Leave' : 'Active';
    if (employee.status !== status) await this.employees.update(employeeId, { $set: { status } });
  }

  private buildBalance(
    types: Array<{ type: LeaveType; days: number }>,
    usage: Array<{ type: LeaveType; days: number }>,
  ): LeaveBalance {
    const balance = {} as LeaveBalance;
    LEAVE_TYPES.forEach((type) => {
      const entitled = types.find((t) => t.type === type)?.days ?? 0;
      const used = usage.filter((u) => u.type === type).reduce((sum, u) => sum + u.days, 0);
      balance[type] = { entitled, used, remaining: Math.max(0, entitled - used) };
    });
    return balance;
  }

  private async review(id: string, status: 'Approved' | 'Rejected', reviewer: AuthUser): Promise<HydratedDocument<ILeave>> {
    const leave = await this.leaves.findById(id);
    if (!leave) throw new NotFoundError('Leave request');
    if (leave.status !== 'Pending') throw new ValidationError(`This request has already been ${leave.status.toLowerCase()}`);

    await this.leaves.update(id, {
      $set: { status, reviewedBy: reviewer.id as never, reviewedAt: new Date() },
    });
    const employeeId = leave.employee.toString();
    await this.syncEmployeeStatus(employeeId);

    const range = `${leave.startDate.toISOString().slice(0, 10)} → ${leave.endDate.toISOString().slice(0, 10)}`;
    await this.notifications.notify({
      type: status === 'Approved' ? 'leave.approved' : 'leave.rejected',
      title: `Leave request ${status.toLowerCase()}`,
      message: `Your ${leave.type} leave (${range}) was ${status.toLowerCase()}.`,
      level: status === 'Approved' ? 'success' : 'warning',
      recipientEmployee: employeeId,
      link: '/leaves',
    });
    return this.getById(id);
  }
}
