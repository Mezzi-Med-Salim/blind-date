import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Download, FileText, Percent, TrendingDown, UserMinus, UserPlus, Users } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { dashboardApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ErrorState, MiniStat, PageHeader } from '@/components/common';
import { departmentColor } from '@/lib/constants';
import { Exporter } from '@/lib/export';
import { getErrorMessage } from '@/lib/utils';
import type { ReportOverview } from '@/types';

const axis = { tickLine: false, axisLine: false, tick: { fill: '#64748B', fontSize: 12 } } as const;
const tooltipStyle = { borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 };

function sections(report: ReportOverview) {
  return {
    headcount: report.headcount.map((h) => ({ Month: h.month, Headcount: h.headcount, Joins: h.joins, Exits: h.exits, 'Turnover %': h.turnoverRate })),
    attendance: report.attendance.map((a) => ({ Month: a.month, Present: a.present, Late: a.late, Absent: a.absent, 'Attendance %': a.rate })),
    leave: report.leaveUsage.map((l) => ({ Month: l.month, Annual: l.Annual, Sick: l.Sick, Personal: l.Personal, Total: l.Annual + l.Sick + l.Personal })),
    departments: report.departments.map((d) => ({ Department: d.name, Employees: d.count, 'Share %': d.percentage })),
  };
}

export default function ReportsPage() {
  const [months, setMonths] = useState(12);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['reports', months], queryFn: () => dashboardApi.reports(months) });

  const exportCsv = (key: keyof ReturnType<typeof sections>) => {
    if (!data) return;
    Exporter.downloadCsv(`${key}-report-${new Date().toISOString().slice(0, 10)}`, sections(data)[key]);
    toast.success('CSV exported');
  };

  const exportPdf = () => {
    if (!data) return;
    const s = sections(data);
    Exporter.downloadPdf(`hrms-report-${new Date().toISOString().slice(0, 10)}`, 'HR Analytics Report', [
      {
        heading: 'Summary',
        rows: [
          { Metric: 'Current headcount', Value: data.totals.currentHeadcount },
          { Metric: 'New hires', Value: data.totals.joins },
          { Metric: 'Exits', Value: data.totals.exits },
          { Metric: 'Turnover rate', Value: `${data.totals.turnoverRate}%` },
          { Metric: 'Average attendance rate', Value: `${data.totals.averageAttendanceRate}%` },
          { Metric: 'Leave days taken', Value: data.totals.leaveDays },
        ],
      },
      { heading: 'Headcount & turnover', rows: s.headcount },
      { heading: 'Attendance rate', rows: s.attendance },
      { heading: 'Leave usage (days)', rows: s.leave },
      { heading: 'Departments', rows: s.departments },
    ], `Last ${months} months · generated ${new Date().toLocaleString('en-US')}`);
    toast.success('PDF report downloaded');
  };

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Headcount, turnover, attendance and leave analytics."
        actions={
          <>
            <Select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-40" aria-label="Range">
              <option value={6}>Last 6 months</option>
              <option value={12}>Last 12 months</option>
              <option value={24}>Last 24 months</option>
            </Select>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" disabled={!data}><Download /> Export CSV</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => exportCsv('headcount')}>Headcount & turnover</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportCsv('attendance')}>Attendance</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportCsv('leave')}>Leave usage</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportCsv('departments')}>Departments</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button onClick={exportPdf} disabled={!data}><FileText /> Export PDF</Button>
          </>
        }
      />

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
          <div className="grid gap-6 xl:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)}</div>
        </div>
      ) : isError || !data ? (
        <div className="card-surface"><ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /></div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <MiniStat label="Headcount" value={data.totals.currentHeadcount} icon={Users} tone="blue" />
            <MiniStat label="New hires" value={data.totals.joins} icon={UserPlus} tone="green" />
            <MiniStat label="Exits" value={data.totals.exits} icon={UserMinus} tone="red" />
            <MiniStat label="Turnover rate" value={`${data.totals.turnoverRate}%`} icon={TrendingDown} tone="orange" />
            <MiniStat label="Avg. attendance" value={`${data.totals.averageAttendanceRate}%`} icon={Percent} tone="purple" />
            <MiniStat label="Leave days" value={data.totals.leaveDays} icon={CalendarDays} tone="slate" />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Headcount</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.headcount} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#E2E8F0" />
                    <XAxis dataKey="label" {...axis} />
                    <YAxis yAxisId="left" {...axis} allowDecimals={false} />
                    <YAxis yAxisId="right" orientation="right" {...axis} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar yAxisId="right" dataKey="joins" name="Joins" fill="#22C55E" radius={[4, 4, 0, 0]} barSize={10} />
                    <Bar yAxisId="right" dataKey="exits" name="Exits" fill="#EF4444" radius={[4, 4, 0, 0]} barSize={10} />
                    <Line yAxisId="left" type="monotone" dataKey="headcount" name="Headcount" stroke="#2563EB" strokeWidth={2.5} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Turnover rate (%)</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.headcount} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="turnoverFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F97316" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#F97316" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#E2E8F0" />
                    <XAxis dataKey="label" {...axis} />
                    <YAxis {...axis} unit="%" />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}%`, 'Turnover']} />
                    <Area type="monotone" dataKey="turnoverRate" stroke="#F97316" strokeWidth={2.5} fill="url(#turnoverFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Attendance rate (%)</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.attendance.filter((a) => a.rate > 0)} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="attFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22C55E" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#22C55E" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#E2E8F0" />
                    <XAxis dataKey="label" {...axis} />
                    <YAxis {...axis} domain={[80, 100]} unit="%" />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}%`, 'Attendance']} />
                    <Area type="monotone" dataKey="rate" stroke="#16A34A" strokeWidth={2.5} fill="url(#attFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Leave usage (days)</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leaveUsage} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#E2E8F0" />
                    <XAxis dataKey="label" {...axis} />
                    <YAxis {...axis} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#F1F5F9' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Annual" stackId="l" fill="#2563EB" />
                    <Bar dataKey="Sick" stackId="l" fill="#EF4444" />
                    <Bar dataKey="Personal" stackId="l" fill="#22C55E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Employees by department</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {data.departments.map((d) => (
                <div key={d.name} className="flex items-center gap-3 text-sm">
                  <span className="w-36 shrink-0 truncate text-slate-600">{d.name}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full" style={{ width: `${d.percentage}%`, backgroundColor: departmentColor(d.name).chart }} />
                  </div>
                  <span className="w-20 text-right font-medium text-slate-900">{d.count} · {d.percentage}%</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
