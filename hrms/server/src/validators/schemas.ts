import { z } from 'zod';
import {
  ATTENDANCE_STATUSES,
  CANDIDATE_STAGES,
  EMPLOYEE_STATUSES,
  LEAVE_STATUSES,
  LEAVE_TYPES,
  PAYROLL_STATUSES,
  POSITION_STATUSES,
  ROLES,
} from '../models';
import { dateString, monthString, objectId, pagination, timeString } from './common';

export class AuthSchemas {
  static readonly login = z.object({
    email: z.string().email(),
    password: z.string().min(1, 'Password is required'),
  });
  static readonly register = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    role: z.enum(ROLES),
    employeeId: objectId.nullable().optional(),
  });
  static readonly profile = z
    .object({ name: z.string().min(2).optional(), email: z.string().email().optional() })
    .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
  static readonly password = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
  });
}

export class EmployeeSchemas {
  static readonly create = z.object({
    firstName: z.string().trim().min(1, 'First name is required').max(60),
    lastName: z.string().trim().min(1, 'Last name is required').max(60),
    email: z.string().trim().email(),
    phone: z.string().trim().max(30).optional().default(''),
    department: z.string().trim().min(1, 'Department is required'),
    position: z.string().trim().min(1, 'Position is required').max(100),
    joinDate: dateString,
    salary: z.coerce.number().positive('Salary must be positive').max(10_000_000),
    status: z.enum(EMPLOYEE_STATUSES).optional(),
    avatar: z.string().url().or(z.literal('')).optional(),
  });
  static readonly update = EmployeeSchemas.create.partial();
  static readonly list = z.object({
    ...pagination,
    search: z.string().optional(),
    department: z.string().optional(),
    // Omitted = current employees (excludes Terminated); "all" = everyone.
    status: z.enum([...EMPLOYEE_STATUSES, 'all']).optional(),
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  });
  static readonly search = z.object({ q: z.string().default(''), limit: z.coerce.number().int().min(1).max(20).optional() });
}

export class DepartmentSchemas {
  static readonly create = z.object({
    name: z.string().trim().min(2).max(60),
    manager: objectId.nullable().optional(),
    description: z.string().max(300).optional(),
  });
  static readonly update = DepartmentSchemas.create.partial();
}

export class AttendanceSchemas {
  static readonly daily = z.object({ date: dateString.optional(), search: z.string().optional() });
  static readonly month = z.object({ month: monthString.optional() });
  static readonly mark = z.object({
    employeeId: objectId,
    date: dateString,
    status: z.enum(ATTENDANCE_STATUSES),
    checkIn: timeString.optional(),
    checkOut: timeString.optional(),
  });
  static readonly bulk = z.object({
    date: dateString,
    status: z.enum(ATTENDANCE_STATUSES),
    employeeIds: z.array(objectId).min(1).max(1000),
  });
}

export class LeaveSchemas {
  static readonly create = z.object({
    employeeId: objectId.optional(),
    type: z.enum(LEAVE_TYPES),
    startDate: dateString,
    endDate: dateString,
    reason: z.string().max(500).optional(),
  });
  static readonly list = z.object({
    ...pagination,
    status: z.enum(LEAVE_STATUSES).optional(),
    type: z.enum(LEAVE_TYPES).optional(),
    employee: objectId.optional(),
  });
  static readonly balances = z.object({ search: z.string().optional() });
}

export class PayrollSchemas {
  static readonly run = z.object({ month: monthString });
  static readonly list = z.object({
    ...pagination,
    month: monthString.optional(),
    status: z.enum(PAYROLL_STATUSES).optional(),
    search: z.string().optional(),
    employee: objectId.optional(),
  });
}

const goal = z.object({ title: z.string().trim().min(1).max(200), completed: z.boolean().default(false) });

export class PerformanceSchemas {
  static readonly create = z.object({
    employeeId: objectId,
    cycle: z.string().trim().min(2).max(40),
    rating: z.coerce.number().int().min(1).max(5),
    goals: z.array(goal).max(20).optional(),
    comments: z.string().max(2000).optional(),
  });
  static readonly update = PerformanceSchemas.create.omit({ employeeId: true }).partial();
  static readonly list = z.object({
    ...pagination,
    cycle: z.string().optional(),
    employee: objectId.optional(),
    minRating: z.coerce.number().int().min(1).max(5).optional(),
  });
}

export class RecruitmentSchemas {
  static readonly position = z.object({
    title: z.string().trim().min(2).max(100),
    department: z.string().trim().min(1),
    status: z.enum(POSITION_STATUSES).optional(),
    location: z.string().max(100).optional(),
    employmentType: z.string().max(50).optional(),
    description: z.string().max(2000).optional(),
  });
  static readonly positionUpdate = RecruitmentSchemas.position.partial();
  static readonly positionList = z.object({ status: z.enum(POSITION_STATUSES).optional() });
  static readonly candidate = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().email().or(z.literal('')).optional(),
    phone: z.string().max(30).optional(),
    positionId: objectId,
    stage: z.enum(CANDIDATE_STAGES).optional(),
    rating: z.coerce.number().min(0).max(5).optional(),
    notes: z.string().max(2000).optional(),
  });
  static readonly candidateUpdate = RecruitmentSchemas.candidate.partial();
  static readonly candidateList = z.object({ position: objectId.optional(), stage: z.enum(CANDIDATE_STAGES).optional() });
  static readonly stage = z.object({ stage: z.enum(CANDIDATE_STAGES) });
}

export class SettingsSchemas {
  static readonly company = z.object({
    name: z.string().trim().min(2),
    email: z.string().email(),
    phone: z.string().max(30),
    address: z.string().max(200),
    website: z.string().max(200),
    currency: z.string().min(3).max(3),
    timezone: z.string().min(1).max(60),
  });
  static readonly leaveTypes = z.object({
    leaveTypes: z
      .array(
        z.object({
          type: z.enum(LEAVE_TYPES),
          days: z.coerce.number().int().min(0).max(365),
          color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          description: z.string().max(200).optional(),
        }),
      )
      .min(1),
  });
}

export class DashboardSchemas {
  static readonly stats = z.object({ period: z.enum(['week', 'month', 'quarter', 'year']).optional() });
  static readonly reports = z.object({ months: z.coerce.number().int().min(3).max(24).optional() });
}
