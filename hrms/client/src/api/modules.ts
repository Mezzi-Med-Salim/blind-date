import type {
  AppNotification,
  AttendanceRecord,
  AttendanceStatus,
  Candidate,
  CandidateInput,
  CandidateStage,
  CompanyInfo,
  CyclesInfo,
  DailyAttendance,
  DashboardStats,
  Department,
  DepartmentInput,
  Employee,
  EmployeeAttendanceHistory,
  EmployeeInput,
  JobPosition,
  Leave,
  LeaveBalance,
  LeaveInput,
  LeaveTypeConfig,
  MonthlyAttendance,
  Payroll,
  PayrollMonthSummary,
  Period,
  PositionInput,
  ReportOverview,
  Review,
  ReviewInput,
  RunPayrollResult,
  Settings,
  User,
} from '@/types';
import { ApiClient } from './ApiClient';
import { BaseApi } from './BaseApi';

export class AuthApi {
  private readonly client = ApiClient.getInstance();

  login(email: string, password: string): Promise<{ token: string; user: User }> {
    return this.client.post('/auth/login', { email, password });
  }

  me(): Promise<User> {
    return this.client.get('/auth/me');
  }

  updateProfile(data: { name?: string; email?: string }): Promise<User> {
    return this.client.put('/auth/me', data);
  }

  changePassword(currentPassword: string, newPassword: string): Promise<null> {
    return this.client.put('/auth/me/password', { currentPassword, newPassword });
  }
}

export class EmployeeApi extends BaseApi<Employee, EmployeeInput> {
  constructor() {
    super('employees');
  }

  search(q: string, limit = 8): Promise<Employee[]> {
    return this.client.get<Employee[]>(this.url('/search'), { q, limit });
  }
}

export class DepartmentApi extends BaseApi<Department, DepartmentInput> {
  constructor() {
    super('departments');
  }
}

export class AttendanceApi extends BaseApi<AttendanceRecord> {
  constructor() {
    super('attendance');
  }

  daily(date: string, search?: string): Promise<DailyAttendance> {
    return this.client.get(this.url(), { date, search });
  }

  summary(month: string): Promise<MonthlyAttendance> {
    return this.client.get(this.url('/summary'), { month });
  }

  history(employeeId: string, month?: string): Promise<EmployeeAttendanceHistory> {
    return this.client.get(this.url(`/employee/${employeeId}`), { month });
  }

  mark(input: { employeeId: string; date: string; status: AttendanceStatus; checkIn?: string; checkOut?: string }): Promise<AttendanceRecord> {
    return this.client.put(this.url('/mark'), input);
  }

  bulk(date: string, status: AttendanceStatus, employeeIds: string[]): Promise<{ updated: number }> {
    return this.client.post(this.url('/bulk'), { date, status, employeeIds });
  }
}

export class LeaveApi extends BaseApi<Leave, LeaveInput> {
  constructor() {
    super('leaves');
  }

  approve(id: string): Promise<Leave> {
    return this.client.patch(this.url(`/${id}/approve`));
  }

  reject(id: string): Promise<Leave> {
    return this.client.patch(this.url(`/${id}/reject`));
  }

  balances(search?: string): Promise<Array<{ employee: Employee; balance: LeaveBalance }>> {
    return this.client.get(this.url('/balances'), { search });
  }

  balanceFor(employeeId: string): Promise<LeaveBalance> {
    return this.client.get(this.url(`/balance/${employeeId}`));
  }

  myBalance(): Promise<LeaveBalance | null> {
    return this.client.get(this.url('/balance/me'));
  }
}

export class PayrollApi extends BaseApi<Payroll, never> {
  constructor() {
    super('payroll');
  }

  months(): Promise<PayrollMonthSummary[]> {
    return this.client.get(this.url('/months'));
  }

  run(month: string): Promise<RunPayrollResult> {
    return this.client.post(this.url('/run'), { month });
  }

  markPaid(id: string): Promise<Payroll> {
    return this.client.patch(this.url(`/${id}/pay`));
  }

  markMonthPaid(month: string): Promise<{ updated: number }> {
    return this.client.patch(this.url('/pay-month'), { month });
  }
}

export class PerformanceApi extends BaseApi<Review, ReviewInput, Partial<Omit<ReviewInput, 'employeeId'>>> {
  constructor() {
    super('performance');
  }

  cycles(): Promise<CyclesInfo> {
    return this.client.get(this.url('/cycles'));
  }
}

export class PositionApi extends BaseApi<JobPosition, PositionInput> {
  constructor() {
    super('recruitment/positions');
  }
}

export class CandidateApi extends BaseApi<Candidate, CandidateInput> {
  constructor() {
    super('recruitment/candidates');
  }

  moveStage(id: string, stage: CandidateStage): Promise<Candidate> {
    return this.client.patch(this.url(`/${id}/stage`), { stage });
  }
}

export class DashboardApi {
  private readonly client = ApiClient.getInstance();

  stats(period: Period): Promise<DashboardStats> {
    return this.client.get('/dashboard/stats', { period });
  }

  reports(months: number): Promise<ReportOverview> {
    return this.client.get('/reports/overview', { months });
  }
}

export class NotificationApi {
  private readonly client = ApiClient.getInstance();

  list(): Promise<{ items: AppNotification[]; unread: number }> {
    return this.client.get('/notifications');
  }

  markRead(id: string): Promise<AppNotification> {
    return this.client.patch(`/notifications/${id}/read`);
  }

  markAllRead(): Promise<{ updated: number }> {
    return this.client.patch('/notifications/read-all');
  }
}

export class SettingsApi {
  private readonly client = ApiClient.getInstance();

  get(): Promise<Settings> {
    return this.client.get('/settings');
  }

  updateCompany(company: CompanyInfo): Promise<Settings> {
    return this.client.put('/settings/company', company);
  }

  updateLeaveTypes(leaveTypes: LeaveTypeConfig[]): Promise<Settings> {
    return this.client.put('/settings/leave-types', { leaveTypes });
  }
}
