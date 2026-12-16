import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Kpi } from '@/types';

const TONES = {
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-emerald-50 text-emerald-600',
  orange: 'bg-orange-50 text-orange-500',
  purple: 'bg-violet-50 text-violet-600',
};

interface KpiCardProps {
  label: string;
  kpi: Kpi;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  comparison: string;
}

export function KpiCard({ label, kpi, icon: Icon, tone, comparison }: KpiCardProps) {
  const up = kpi.change >= 0;
  return (
    <div className="card-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{kpi.value.toLocaleString('en-US')}</p>
        </div>
        <div className={cn('flex h-12 w-12 items-center justify-center rounded-2xl', TONES[tone])}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-sm">
        <span className={cn('inline-flex items-center gap-0.5 font-semibold', up ? 'text-emerald-600' : 'text-red-500')}>
          {up ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
          {up ? '+' : ''}
          {kpi.change}%
        </span>
        <span className="truncate text-slate-500">{comparison}</span>
      </div>
    </div>
  );
}
