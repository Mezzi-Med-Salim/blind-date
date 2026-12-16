import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Briefcase, CalendarOff, UserCheck, Users } from 'lucide-react';
import { dashboardApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DepartmentBadge, EmployeeAvatar, EmptyState, ErrorState, StatusBadge } from '@/components/common';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { DepartmentChart } from '@/components/dashboard/DepartmentChart';
import { HeadcountChart } from '@/components/dashboard/HeadcountChart';
import { QuickActions } from '@/components/dashboard/QuickActions';
import { format, getErrorMessage } from '@/lib/utils';
import type { Period } from '@/types';

const PERIODS: Array<{ value: Period; label: string; comparison: string }> = [
  { value: 'week', label: 'This Week', comparison: 'vs last week' },
  { value: 'month', label: 'This Month', comparison: 'vs last month' },
  { value: 'quarter', label: 'This Quarter', comparison: 'vs last quarter' },
  { value: 'year', label: 'This Year', comparison: 'vs last year' },
];

function ViewAll({ to }: { to: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
      View All <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[136px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <div className="grid gap-6 xl:grid-cols-5">
        <Skeleton className="h-80 rounded-2xl xl:col-span-3" />
        <Skeleton className="h-80 rounded-2xl xl:col-span-2" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>('month');
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard', period],
    queryFn: () => dashboardApi.stats(period),
  });
  const comparison = PERIODS.find((p) => p.value === period)!.comparison;
  const firstName = user?.role === 'Admin' ? 'HR Admin' : user?.name.split(' ')[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome Back, {firstName} 👋</h2>
          <p className="mt-1 text-sm text-muted-foreground">Here's what's happening in your organization today.</p>
        </div>
        <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="w-full sm:w-44" aria-label="Period">
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError || !data ? (
        <div className="card-surface">
          <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total Employees" kpi={data.totalEmployees} icon={Users} tone="blue" comparison={comparison} />
            <KpiCard label="Present Today" kpi={data.presentToday} icon={UserCheck} tone="green" comparison={comparison} />
            <KpiCard label="On Leave" kpi={data.onLeave} icon={CalendarOff} tone="orange" comparison={comparison} />
            <KpiCard label="Open Positions" kpi={data.openPositions} icon={Briefcase} tone="purple" comparison={comparison} />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Employees by Department</CardTitle>
              </CardHeader>
              <CardContent>
                {data.employeesByDepartment.length === 0 ? (
                  <EmptyState title="No employees yet" />
                ) : (
                  <DepartmentChart data={data.employeesByDepartment} total={data.totalEmployees.value} />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Headcount Trend</CardTitle>
                <span className="text-xs font-medium text-slate-500">Last 6 months</span>
              </CardHeader>
              <CardContent>
                <HeadcountChart data={data.headcountTrend} />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader>
                <CardTitle>Recent Employees</CardTitle>
                <ViewAll to="/employees" />
              </CardHeader>
              {data.recentEmployees.length === 0 ? (
                <EmptyState title="No recent hires" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="hidden sm:table-cell">Status</TableHead>
                      <TableHead className="text-right">Join Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentEmployees.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>
                          <Link to={`/employees/${e.id}`} className="flex items-center gap-3">
                            <EmployeeAvatar employee={e} />
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-slate-900">{e.fullName}</span>
                              <span className="block truncate text-xs text-slate-500">{e.position}</span>
                            </span>
                          </Link>
                        </TableCell>
                        <TableCell><DepartmentBadge name={e.department} /></TableCell>
                        <TableCell className="hidden sm:table-cell"><StatusBadge status={e.status} /></TableCell>
                        <TableCell className="whitespace-nowrap text-right text-slate-500">{format.date(e.joinDate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle>Upcoming Leaves</CardTitle>
                <ViewAll to="/leaves" />
              </CardHeader>
              <CardContent>
                {data.upcomingLeaves.length === 0 ? (
                  <EmptyState icon={CalendarOff} title="No upcoming leaves" description="Approved and pending requests will show up here." />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.upcomingLeaves.map((leave) =>
                      leave.employee ? (
                        <li key={leave.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                          <EmployeeAvatar employee={leave.employee} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-900">{leave.employee.fullName}</p>
                            <p className="truncate text-xs text-slate-500">
                              {format.dateRange(leave.startDate, leave.endDate)}
                              {leave.status === 'Pending' && ' · Pending'}
                            </p>
                          </div>
                          <StatusBadge status={leave.type} />
                        </li>
                      ) : null,
                    )}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <h3 className="mb-3 text-base font-semibold text-slate-900">Quick Actions</h3>
            <QuickActions />
          </div>
        </>
      )}
    </div>
  );
}
