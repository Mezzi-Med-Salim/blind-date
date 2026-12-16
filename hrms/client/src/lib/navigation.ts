import {
  BarChart3,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  LayoutDashboard,
  Settings,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/types';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  roles: Role[];
  keywords?: string[];
}

const STAFF: Role[] = ['Admin', 'HR'];
const ALL: Role[] = ['Admin', 'HR', 'Employee'];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard, roles: STAFF, keywords: ['home', 'overview', 'kpi'] },
  { label: 'Employees', path: '/employees', icon: Users, roles: STAFF, keywords: ['people', 'staff', 'directory'] },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck, roles: STAFF, keywords: ['present', 'absent', 'late'] },
  { label: 'Leave Management', path: '/leaves', icon: CalendarDays, roles: ALL, keywords: ['leave', 'vacation', 'time off', 'holiday'] },
  { label: 'Payroll', path: '/payroll', icon: Wallet, roles: ALL, keywords: ['salary', 'payslip', 'pay'] },
  { label: 'Performance', path: '/performance', icon: TrendingUp, roles: ALL, keywords: ['review', 'rating', 'goals'] },
  { label: 'Recruitment', path: '/recruitment', icon: Briefcase, roles: STAFF, keywords: ['hiring', 'candidates', 'jobs', 'positions'] },
  { label: 'Reports', path: '/reports', icon: BarChart3, roles: STAFF, keywords: ['analytics', 'turnover', 'headcount', 'export'] },
  { label: 'Settings', path: '/settings', icon: Settings, roles: ALL, keywords: ['company', 'profile', 'departments', 'leave types'] },
];

export const navFor = (role?: Role) => NAV_ITEMS.filter((item) => (role ? item.roles.includes(role) : false));

export const homePathFor = (role?: Role) => (role === 'Employee' ? '/leaves' : '/');

export function titleForPath(pathname: string): string {
  if (pathname.startsWith('/employees/')) return 'Employee Details';
  const match = [...NAV_ITEMS].sort((a, b) => b.path.length - a.path.length).find((item) =>
    item.path === '/' ? pathname === '/' : pathname.startsWith(item.path),
  );
  return match?.label ?? 'HRMS';
}
