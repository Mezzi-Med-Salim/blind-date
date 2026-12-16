import type { AttendanceStatus, CandidateStage, EmployeeStatus, LeaveStatus, LeaveType } from '@/types';

export const DEPARTMENT_COLORS: Record<string, { chart: string; badge: string }> = {
  Technology: { chart: '#2563EB', badge: 'bg-blue-50 text-blue-700 ring-blue-600/20' },
  Marketing: { chart: '#8B5CF6', badge: 'bg-violet-50 text-violet-700 ring-violet-600/20' },
  Sales: { chart: '#10B981', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  HR: { chart: '#F59E0B', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  Finance: { chart: '#EC4899', badge: 'bg-pink-50 text-pink-700 ring-pink-600/20' },
  Operations: { chart: '#06B6D4', badge: 'bg-cyan-50 text-cyan-700 ring-cyan-600/20' },
  'Customer Support': { chart: '#F97316', badge: 'bg-orange-50 text-orange-700 ring-orange-600/20' },
  Legal: { chart: '#64748B', badge: 'bg-slate-100 text-slate-700 ring-slate-600/20' },
  Others: { chart: '#94A3B8', badge: 'bg-slate-100 text-slate-700 ring-slate-600/20' },
};

export const departmentColor = (name: string) =>
  DEPARTMENT_COLORS[name] ?? { chart: '#94A3B8', badge: 'bg-slate-100 text-slate-700 ring-slate-600/20' };

export const EMPLOYEE_STATUSES: EmployeeStatus[] = ['Active', 'On Leave', 'Inactive', 'Terminated'];
export const LEAVE_TYPES: LeaveType[] = ['Annual', 'Sick', 'Personal'];
export const LEAVE_STATUSES: LeaveStatus[] = ['Pending', 'Approved', 'Rejected'];
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['Present', 'Absent', 'Late'];
export const CANDIDATE_STAGES: CandidateStage[] = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired'];

export const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'On Leave': 'bg-orange-50 text-orange-700 ring-orange-600/20',
  Inactive: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Terminated: 'bg-red-50 text-red-700 ring-red-600/20',
  Present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Absent: 'bg-red-50 text-red-700 ring-red-600/20',
  Late: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Unmarked: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Rejected: 'bg-red-50 text-red-700 ring-red-600/20',
  Annual: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  Sick: 'bg-red-50 text-red-700 ring-red-600/20',
  Personal: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Draft: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  Processed: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Open: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  'On Hold': 'bg-amber-50 text-amber-700 ring-amber-600/20',
  Closed: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

export const STAGE_COLORS: Record<CandidateStage, string> = {
  Applied: 'bg-slate-400',
  Screening: 'bg-blue-500',
  Interview: 'bg-violet-500',
  Offer: 'bg-amber-500',
  Hired: 'bg-emerald-500',
};
