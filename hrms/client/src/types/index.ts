export type Role = 'Admin' | 'HR' | 'Employee';
export type EmployeeStatus = 'Active' | 'On Leave' | 'Inactive' | 'Terminated';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type DailyStatus = AttendanceStatus | 'On Leave' | 'Unmarked';
export type LeaveType = 'Annual' | 'Sick' | 'Personal';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';
export type PayrollStatus = 'Draft' | 'Processed' | 'Paid';
export type PositionStatus = 'Open' | 'On Hold' | 'Closed';
export type CandidateStage = 'Applied' | 'Screening' | 'Interview' | 'Offer' | 'Hired';
export type Period = 'week' | 'month' | 'quarter' | 'year';

export interface Entity {
  id: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface Employee extends Entity {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joinDate: string;
  salary: number;
  status: EmployeeStatus;
  avatar?: string;
  exitDate?: string | null;
}

export interface EmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joinDate: string;
  salary: number;
  status: EmployeeStatus;
}

export interface User extends Entity {
  name: string;
  email: string;
  role: Role;
  employeeRef?: Employee | string | null;
}

export interface Department extends Entity {
  name: string;
  description?: string;
  manager?: Employee | null;
  employeeCount: number;
}

export interface DepartmentInput {
  name: string;
  description?: string;
  manager?: string | null;
}

export interface AttendanceRecord extends Entity {
  employee: string;
  date: string;
  status: AttendanceStatus;
  checkIn?: string;
  checkOut?: string;
}

export interface DailyAttendanceRow {
  employee: Employee;
  status: DailyStatus;
  checkIn: string;
  checkOut: string;
  recordId: string | null;
}

export interface DailyAttendance {
  date: string;
  summary: Record<DailyStatus, number>;
  rows: DailyAttendanceRow[];
}

export interface MonthlyAttendance {
  month: string;
  workingDays: number;
  totals: Record<AttendanceStatus, number>;
  attendanceRate: number;
  rows: Array<{ employee: Employee; Present: number; Absent: number; Late: number; rate: number }>;
}

export interface EmployeeAttendanceHistory {
  month: string;
  counts: Record<AttendanceStatus, number>;
  records: AttendanceRecord[];
}

export interface Leave extends Entity {
  employee: Employee | null;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  status: LeaveStatus;
  reason?: string;
  reviewedAt?: string | null;
}

export interface LeaveInput {
  employeeId?: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  reason?: string;
}

export type LeaveBalance = Record<LeaveType, { entitled: number; used: number; remaining: number }>;

export interface PayLine {
  name: string;
  amount: number;
}

export interface Payroll extends Entity {
  employee: Employee | null;
  month: string;
  base: number;
  allowances: number;
  deductions: number;
  net: number;
  status: PayrollStatus;
  breakdown: { allowances: PayLine[]; deductions: PayLine[] };
  paidAt?: string | null;
}

export interface PayrollMonthSummary {
  month: string;
  count: number;
  base: number;
  allowances: number;
  deductions: number;
  net: number;
  paid: number;
}

export interface RunPayrollResult {
  month: string;
  processed: number;
  skippedPaid: number;
  totalNet: number;
}

export interface Goal {
  title: string;
  completed: boolean;
}

export interface Review extends Entity {
  employee: Employee | null;
  cycle: string;
  rating: number;
  goals: Goal[];
  comments?: string;
}

export interface ReviewInput {
  employeeId: string;
  cycle: string;
  rating: number;
  goals: Goal[];
  comments?: string;
}

export interface CyclesInfo {
  cycles: Array<{ cycle: string; count: number; averageRating: number }>;
  latest: string | null;
  distribution: Record<string, number>;
}

export interface JobPosition extends Entity {
  title: string;
  department: string;
  status: PositionStatus;
  location?: string;
  employmentType?: string;
  description?: string;
  openedAt: string;
  closedAt?: string | null;
  candidateCount?: number;
}

export interface PositionInput {
  title: string;
  department: string;
  status: PositionStatus;
  location?: string;
  employmentType?: string;
  description?: string;
}

export interface Candidate extends Entity {
  name: string;
  email?: string;
  phone?: string;
  position: JobPosition | null;
  stage: CandidateStage;
  rating?: number;
  notes?: string;
}

export interface CandidateInput {
  name: string;
  email?: string;
  phone?: string;
  positionId: string;
  stage?: CandidateStage;
  rating?: number;
  notes?: string;
}

export interface Kpi {
  value: number;
  previous: number;
  change: number;
}

export interface DepartmentSlice {
  name: string;
  count: number;
  percentage: number;
}

export interface DashboardStats {
  period: Period;
  generatedAt: string;
  totalEmployees: Kpi;
  presentToday: Kpi;
  onLeave: Kpi;
  openPositions: Kpi;
  employeesByDepartment: DepartmentSlice[];
  headcountTrend: Array<{ month: string; label: string; headcount: number }>;
  recentEmployees: Employee[];
  upcomingLeaves: Leave[];
}

export interface ReportOverview {
  months: number;
  headcount: Array<{ month: string; label: string; headcount: number; joins: number; exits: number; turnoverRate: number }>;
  attendance: Array<{ month: string; label: string; present: number; late: number; absent: number; rate: number }>;
  leaveUsage: Array<{ month: string; label: string; Annual: number; Sick: number; Personal: number }>;
  departments: DepartmentSlice[];
  totals: {
    joins: number;
    exits: number;
    currentHeadcount: number;
    averageAttendanceRate: number;
    leaveDays: number;
    turnoverRate: number;
  };
}

export interface AppNotification extends Entity {
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  link?: string;
  read: boolean;
}

export interface CompanyInfo {
  name: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  currency: string;
  timezone: string;
}

export interface LeaveTypeConfig {
  type: LeaveType;
  days: number;
  color: string;
  description?: string;
}

export interface Settings extends Entity {
  company: CompanyInfo;
  leaveTypes: LeaveTypeConfig[];
}
