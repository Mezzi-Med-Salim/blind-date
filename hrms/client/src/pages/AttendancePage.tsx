import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CheckCheck, Clock, Download, Loader2, Percent, Search, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { attendanceApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DepartmentBadge, EmployeeCell, EmptyState, ErrorState, MiniStat, PageHeader, Pagination, StatusBadge, TableSkeleton } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import { ATTENDANCE_STATUSES } from '@/lib/constants';
import { Exporter } from '@/lib/export';
import { cn, format, getErrorMessage, toDateInput, toMonthInput } from '@/lib/utils';
import type { AttendanceStatus, DailyAttendance } from '@/types';

const PAGE_SIZE = 15;
const TOGGLE_STYLES: Record<AttendanceStatus, string> = {
  Present: 'data-[active=true]:bg-emerald-600 data-[active=true]:text-white',
  Late: 'data-[active=true]:bg-amber-500 data-[active=true]:text-white',
  Absent: 'data-[active=true]:bg-red-500 data-[active=true]:text-white',
};

function DailyView() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(toDateInput());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 250);
  const queryKey = ['attendance', 'daily', date, debounced];

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey,
    queryFn: () => attendanceApi.daily(date, debounced),
  });

  const mark = useMutation({
    mutationFn: (vars: { employeeId: string; status: AttendanceStatus }) => attendanceApi.mark({ ...vars, date }),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<DailyAttendance>(queryKey);
      if (previous) {
        const rows = previous.rows.map((r) => (r.employee.id === vars.employeeId ? { ...r, status: vars.status } : r));
        const summary = { Present: 0, Absent: 0, Late: 0, 'On Leave': 0, Unmarked: 0 };
        rows.forEach((r) => (summary[r.status] += 1));
        queryClient.setQueryData<DailyAttendance>(queryKey, { ...previous, rows, summary });
      }
      return { previous };
    },
    onSuccess: (_record, vars) => {
      const row = data?.rows.find((r) => r.employee.id === vars.employeeId);
      toast.success(`Marked ${vars.status}`, { description: row?.employee.fullName });
    },
    onError: (err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error('Could not save attendance', { description: getErrorMessage(err) });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const bulk = useMutation({
    mutationFn: (ids: string[]) => attendanceApi.bulk(date, 'Present', ids),
    onSuccess: (result) => {
      toast.success('Attendance updated', { description: `${result.updated} employee(s) marked Present.` });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast.error('Bulk update failed', { description: getErrorMessage(err) }),
  });

  const rows = data?.rows ?? [];
  const unmarked = rows.filter((r) => r.status === 'Unmarked').map((r) => r.employee.id);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isFuture = date > toDateInput();

  return (
    <div className="space-y-4">
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <MiniStat label="Present" value={data.summary.Present} icon={UserCheck} tone="green" />
          <MiniStat label="Late" value={data.summary.Late} icon={Clock} tone="orange" />
          <MiniStat label="Absent" value={data.summary.Absent} icon={UserX} tone="red" />
          <MiniStat label="On Leave" value={data.summary['On Leave']} icon={CalendarCheck} tone="purple" />
          <MiniStat label="Unmarked" value={data.summary.Unmarked} icon={Clock} tone="slate" />
        </div>
      )}
      <div className="card-surface">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <Input type="date" value={date} max={toDateInput()} onChange={(e) => { setDate(e.target.value); setPage(1); }} className="md:w-48" aria-label="Date" />
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search employee or department…" className="pl-9" />
          </div>
          <Button variant="outline" disabled={unmarked.length === 0 || bulk.isPending || isFuture} onClick={() => bulk.mutate(unmarked)}>
            {bulk.isPending ? <Loader2 className="animate-spin" /> : <CheckCheck />} Mark {unmarked.length} unmarked as Present
          </Button>
        </div>
        {isLoading ? (
          <TableSkeleton rows={8} columns={4} />
        ) : isError ? (
          <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No employees found" description="Nobody was employed on this date or matches your search." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead className="hidden md:table-cell">Department</TableHead>
                  <TableHead className="hidden sm:table-cell">Check in / out</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Mark</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((row) => (
                  <TableRow key={row.employee.id}>
                    <TableCell className="max-w-[240px]"><EmployeeCell employee={row.employee} /></TableCell>
                    <TableCell className="hidden md:table-cell"><DepartmentBadge name={row.employee.department} /></TableCell>
                    <TableCell className="hidden whitespace-nowrap text-slate-500 sm:table-cell">
                      {row.checkIn ? `${row.checkIn} – ${row.checkOut || '…'}` : '—'}
                    </TableCell>
                    <TableCell><StatusBadge status={row.status} /></TableCell>
                    <TableCell className="text-right">
                      {row.status === 'On Leave' ? (
                        <span className="text-xs text-slate-400">Approved leave</span>
                      ) : (
                        <div className="inline-flex rounded-lg border bg-slate-50 p-0.5" role="group" aria-label={`Attendance for ${row.employee.fullName}`}>
                          {ATTENDANCE_STATUSES.map((s) => (
                            <button
                              key={s}
                              data-active={row.status === s}
                              disabled={isFuture}
                              onClick={() => row.status !== s && mark.mutate({ employeeId: row.employee.id, status: s })}
                              className={cn('rounded-md px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-white disabled:opacity-50', TOGGLE_STYLES[s])}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination meta={{ total: rows.length, page, limit: PAGE_SIZE, totalPages: Math.ceil(rows.length / PAGE_SIZE) }} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

function MonthlyView() {
  const [month, setMonth] = useState(toMonthInput());
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['attendance', 'summary', month],
    queryFn: () => attendanceApi.summary(month),
  });

  const rows = useMemo(() => {
    const term = search.toLowerCase();
    return (data?.rows ?? []).filter((r) => !term || `${r.employee.fullName} ${r.employee.department}`.toLowerCase().includes(term));
  }, [data, search]);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportCsv = () => {
    Exporter.downloadCsv(
      `attendance-${month}`,
      rows.map((r) => ({ Employee: r.employee.fullName, Department: r.employee.department, Present: r.Present, Late: r.Late, Absent: r.Absent, 'Rate %': r.rate })),
    );
    toast.success('Attendance summary exported');
  };

  return (
    <div className="space-y-4">
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MiniStat label="Attendance rate" value={`${data.attendanceRate}%`} icon={Percent} tone="blue" hint={`${data.workingDays} working days`} />
          <MiniStat label="Present days" value={format.number(data.totals.Present)} icon={UserCheck} tone="green" />
          <MiniStat label="Late arrivals" value={format.number(data.totals.Late)} icon={Clock} tone="orange" />
          <MiniStat label="Absences" value={format.number(data.totals.Absent)} icon={UserX} tone="red" />
        </div>
      )}
      <div className="card-surface">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <Input type="month" value={month} max={toMonthInput()} onChange={(e) => { setMonth(e.target.value); setPage(1); }} className="md:w-48" aria-label="Month" />
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search employee…" className="pl-9" />
          </div>
          <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}><Download /> Export CSV</Button>
        </div>
        {isLoading ? (
          <TableSkeleton rows={8} columns={5} />
        ) : isError ? (
          <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No attendance data for this month" />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead className="text-center">Present</TableHead>
                  <TableHead className="text-center">Late</TableHead>
                  <TableHead className="text-center">Absent</TableHead>
                  <TableHead className="w-48">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((r) => (
                  <TableRow key={r.employee.id}>
                    <TableCell className="max-w-[240px]"><EmployeeCell employee={r.employee} subtitle={r.employee.department} /></TableCell>
                    <TableCell className="text-center font-medium text-emerald-600">{r.Present}</TableCell>
                    <TableCell className="text-center font-medium text-amber-600">{r.Late}</TableCell>
                    <TableCell className="text-center font-medium text-red-500">{r.Absent}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className={cn('h-full rounded-full', r.rate >= 90 ? 'bg-emerald-500' : r.rate >= 75 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${r.rate}%` }} />
                        </div>
                        <span className="w-12 text-right text-xs font-medium text-slate-600">{r.rate}%</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination meta={{ total: rows.length, page, limit: PAGE_SIZE, totalPages: Math.ceil(rows.length / PAGE_SIZE) }} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

export default function AttendancePage() {
  return (
    <div>
      <PageHeader title="Attendance" description="Track daily presence and review monthly attendance." />
      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily view</TabsTrigger>
          <TabsTrigger value="monthly">Monthly summary</TabsTrigger>
        </TabsList>
        <TabsContent value="daily"><DailyView /></TabsContent>
        <TabsContent value="monthly"><MonthlyView /></TabsContent>
      </Tabs>
    </div>
  );
}
