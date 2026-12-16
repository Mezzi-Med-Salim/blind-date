import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Briefcase, CalendarCheck, CalendarDays, Mail, Pencil, Phone, Star, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { attendanceApi, employeeApi, leaveApi, payrollApi, performanceApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog, DepartmentBadge, EmployeeAvatar, EmptyState, ErrorState, MiniStat, StatusBadge, TableSkeleton } from '@/components/common';
import { EmployeeFormDialog } from '@/components/employees/EmployeeFormDialog';
import { LEAVE_TYPES } from '@/lib/constants';
import { format, getErrorMessage, toMonthInput } from '@/lib/utils';

function tenure(joinDate: string): string {
  const months = Math.max(0, Math.floor((Date.now() - new Date(joinDate).getTime()) / (30.44 * 86400000)));
  const years = Math.floor(months / 12);
  if (years === 0) return `${months} mo`;
  return `${years} yr ${months % 12} mo`;
}

export default function EmployeeDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const month = toMonthInput();

  const employeeQuery = useQuery({ queryKey: ['employee', id], queryFn: () => employeeApi.getById(id) });
  const balance = useQuery({ queryKey: ['leave-balance', id], queryFn: () => leaveApi.balanceFor(id) });
  const attendance = useQuery({ queryKey: ['attendance-history', id, month], queryFn: () => attendanceApi.history(id, month) });
  const leaves = useQuery({ queryKey: ['leaves', 'employee', id], queryFn: () => leaveApi.list({ employee: id, limit: 50 }) });
  const payslips = useQuery({ queryKey: ['payroll', 'employee', id], queryFn: () => payrollApi.list({ employee: id, limit: 12 }) });
  const reviews = useQuery({ queryKey: ['performance', 'employee', id], queryFn: () => performanceApi.list({ employee: id, limit: 20 }) });

  const remove = useMutation({
    mutationFn: () => employeeApi.remove(id),
    onSuccess: () => {
      toast.success('Employee deleted');
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/employees');
    },
    onError: (err) => toast.error('Could not delete employee', { description: getErrorMessage(err) }),
  });

  if (employeeQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (employeeQuery.isError || !employeeQuery.data) {
    return (
      <div className="card-surface">
        <ErrorState message={getErrorMessage(employeeQuery.error)} onRetry={() => employeeQuery.refetch()} />
      </div>
    );
  }

  const e = employeeQuery.data;
  const counts = attendance.data?.counts;
  const recorded = counts ? counts.Present + counts.Late + counts.Absent : 0;
  const rate = recorded ? Math.round(((counts!.Present + counts!.Late) / recorded) * 100) : 0;
  const latestReview = reviews.data?.data[0];

  return (
    <div className="space-y-6">
      <Link to="/employees" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to employees
      </Link>

      <div className="card-surface flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-5">
          <EmployeeAvatar employee={e} className="h-20 w-20 text-lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold text-slate-900">{e.fullName}</h2>
              <StatusBadge status={e.status} />
            </div>
            <p className="mt-0.5 text-slate-600">{e.position}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
              <DepartmentBadge name={e.department} />
              <a href={`mailto:${e.email}`} className="flex items-center gap-1.5 hover:text-primary"><Mail className="h-4 w-4" />{e.email}</a>
              {e.phone && <span className="flex items-center gap-1.5"><Phone className="h-4 w-4" />{e.phone}</span>}
              <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />Joined {format.date(e.joinDate)}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil /> Edit</Button>
          <Button variant="outline" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setDeleteOpen(true)}>
            <Trash2 /> Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label="Tenure" value={tenure(e.joinDate)} icon={Briefcase} tone="blue" />
        <MiniStat label="Annual salary" value={format.currency(e.salary)} icon={Wallet} tone="purple" />
        <MiniStat
          label="Annual leave left"
          value={balance.data ? `${balance.data.Annual.remaining} / ${balance.data.Annual.entitled} days` : '—'}
          icon={CalendarDays}
          tone="orange"
        />
        <MiniStat
          label="Attendance this month"
          value={recorded ? `${rate}%` : '—'}
          hint={counts ? `${counts.Present} present · ${counts.Late} late · ${counts.Absent} absent` : undefined}
          icon={CalendarCheck}
          tone="green"
        />
      </div>

      <Tabs defaultValue="attendance" className="card-surface p-4 sm:p-5">
        <TabsList>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="leaves">Leaves</TabsTrigger>
          <TabsTrigger value="payroll">Payroll</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="attendance">
          {attendance.isLoading ? (
            <TableSkeleton rows={5} columns={4} />
          ) : !attendance.data || attendance.data.records.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="No attendance this month" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead>Check in</TableHead><TableHead>Check out</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {attendance.data.records.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{format.date(r.date)}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell>{r.checkIn || '—'}</TableCell>
                    <TableCell>{r.checkOut || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="leaves">
          {balance.data && (
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              {LEAVE_TYPES.map((t) => (
                <div key={t} className="rounded-xl border p-3">
                  <div className="flex items-center justify-between"><StatusBadge status={t} /><span className="text-xs text-slate-500">{balance.data[t].used} used</span></div>
                  <p className="mt-2 text-lg font-semibold">{balance.data[t].remaining} <span className="text-sm font-normal text-slate-500">/ {balance.data[t].entitled} days left</span></p>
                </div>
              ))}
            </div>
          )}
          {leaves.isLoading ? (
            <TableSkeleton rows={4} columns={4} />
          ) : !leaves.data || leaves.data.data.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No leave requests" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Type</TableHead><TableHead>Dates</TableHead><TableHead>Days</TableHead><TableHead>Status</TableHead><TableHead className="hidden md:table-cell">Reason</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {leaves.data.data.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell><StatusBadge status={l.type} /></TableCell>
                    <TableCell className="whitespace-nowrap">{format.dateRange(l.startDate, l.endDate)}</TableCell>
                    <TableCell>{l.days}</TableCell>
                    <TableCell><StatusBadge status={l.status} /></TableCell>
                    <TableCell className="hidden text-slate-500 md:table-cell">{l.reason || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="payroll">
          {payslips.isLoading ? (
            <TableSkeleton rows={4} columns={5} />
          ) : !payslips.data || payslips.data.data.length === 0 ? (
            <EmptyState icon={Wallet} title="No payslips yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Month</TableHead><TableHead className="text-right">Base</TableHead><TableHead className="text-right">Allowances</TableHead><TableHead className="text-right">Deductions</TableHead><TableHead className="text-right">Net</TableHead><TableHead>Status</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {payslips.data.data.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="whitespace-nowrap">{format.month(p.month)}</TableCell>
                    <TableCell className="text-right">{format.currencyPrecise(p.base)}</TableCell>
                    <TableCell className="text-right text-emerald-600">+{format.currencyPrecise(p.allowances)}</TableCell>
                    <TableCell className="text-right text-red-500">−{format.currencyPrecise(p.deductions)}</TableCell>
                    <TableCell className="text-right font-semibold">{format.currencyPrecise(p.net)}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="performance">
          {reviews.isLoading ? (
            <TableSkeleton rows={3} columns={3} />
          ) : !reviews.data || reviews.data.data.length === 0 ? (
            <EmptyState icon={Star} title="No reviews yet" />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {reviews.data.data.map((r) => (
                <div key={r.id} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-900">{r.cycle}{r.id === latestReview?.id && <span className="ml-2 text-xs font-normal text-slate-500">latest</span>}</p>
                    <span className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={i < r.rating ? 'h-4 w-4 fill-amber-400 text-amber-400' : 'h-4 w-4 text-slate-200'} />
                      ))}
                    </span>
                  </div>
                  {r.comments && <p className="mt-2 text-sm text-slate-600">{r.comments}</p>}
                  <ul className="mt-3 space-y-1.5">
                    {r.goals.map((g) => (
                      <li key={g.title} className="flex items-center gap-2 text-sm">
                        <span className={g.completed ? 'h-2 w-2 rounded-full bg-emerald-500' : 'h-2 w-2 rounded-full bg-slate-300'} />
                        <span className={g.completed ? 'text-slate-500 line-through' : 'text-slate-700'}>{g.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <EmployeeFormDialog open={editOpen} onOpenChange={setEditOpen} employee={e} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete employee?"
        description={`${e.fullName} and all related records will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}
