import { useNavigate } from 'react-router-dom';
import { CalendarCheck, CalendarDays, FileBarChart, TrendingUp, UserPlus, Wallet, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const ACTIONS: Array<{ label: string; icon: LucideIcon; to: string; tone: string }> = [
  { label: 'Add Employee', icon: UserPlus, to: '/employees?new=1', tone: 'bg-blue-50 text-blue-600' },
  { label: 'Mark Attendance', icon: CalendarCheck, to: '/attendance', tone: 'bg-emerald-50 text-emerald-600' },
  { label: 'Manage Leave', icon: CalendarDays, to: '/leaves', tone: 'bg-orange-50 text-orange-500' },
  { label: 'Run Payroll', icon: Wallet, to: '/payroll?run=1', tone: 'bg-violet-50 text-violet-600' },
  { label: 'Performance', icon: TrendingUp, to: '/performance', tone: 'bg-pink-50 text-pink-600' },
  { label: 'Generate Report', icon: FileBarChart, to: '/reports', tone: 'bg-cyan-50 text-cyan-600' },
];

export function QuickActions() {
  const navigate = useNavigate();
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {ACTIONS.map(({ label, icon: Icon, to, tone }) => (
        <button
          key={label}
          onClick={() => navigate(to)}
          className="group flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-center transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl transition group-hover:scale-105', tone)}>
            <Icon className="h-6 w-6" />
          </span>
          <span className="text-sm font-medium text-slate-700">{label}</span>
        </button>
      ))}
    </div>
  );
}
