import { useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, Clock, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { leaveApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog, EmployeeCell, EmptyState, ErrorState, MiniStat, PageHeader, Pagination, StatusBadge, TableSkeleton } from '@/components/common';
import { LeaveRequestDialog } from '@/components/leaves/LeaveRequestDialog';
import { useDialogParam } from '@/hooks/useDialogParam';
import { LEAVE_STATUSES, LEAVE_TYPES } from '@/lib/constants';
import { cn, format, getErrorMessage } from '@/lib/utils';
import type { Leave, LeaveBalance, LeaveStatus, LeaveType } from '@/types';

function useInvalidateLeaves() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['leaves'] });
    void queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
    void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['attendance'] });
  };
}

function RequestsTab({ onNew }: { onNew: () => void }) {
  const { isStaff } = useAuth();
  const invalidate = useInvalidateLeaves();
  const [status, setStatus] = useState<LeaveStatus | ''>(isStaff ? 'Pending' : '');
  const [type, setType] = useState<LeaveType | ''>('');
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<Leave | null>(null);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['leaves', 'list', status, type, page],
    queryFn: () => leaveApi.list({ status, type, page, limit: 10 }),
    placeholderData: keepPreviousData,
  });

  const review = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'reject' }) => (action === 'approve' ? leaveApi.approve(id) : leaveApi.reject(id)),
    onSuccess: (leave) => {
      const name = leave.employee?.fullName ?? 'Employee';
      if (leave.status === 'Approved') toast.success('Leave approved', { description: `${name} has been notified.` });
      else toast.warning('Leave rejected', { description: `${name} has been notified.` });
      invalidate();
    },
    onError: (err) => toast.error('Could not update request', { description: getErrorMessage(err) }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => leaveApi.remove(id),
    onSuccess: () => {
      toast.success('Leave request deleted');
      setCancelling(null);
      invalidate();
    },
    onError: (err) => toast.error('Could not delete request', { description: getErrorMessage(err) }),
  });

  return (
    <div className="card-surface">
      <div className="flex flex-col gap-3 p-4 sm:flex-row">
        <Select value={status} onChange={(e) => { setStatus(e.target.value as LeaveStatus | ''); setPage(1); }} className="sm:w-48" aria-label="Status">
          <option value="">All statuses</option>
          {LEAVE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select value={type} onChange={(e) => { setType(e.target.value as LeaveType | ''); setPage(1); }} className="sm:w-48" aria-label="Type">
          <option value="">All types</option>
          {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
      </div>
      {isLoading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={status === 'Pending' ? 'No pending requests' : 'No leave requests'}
          description={status === 'Pending' ? 'You are all caught up. New requests will appear here.' : 'Try another filter or create a request.'}
          action={<Button onClick={onNew}><Plus /> New request</Button>}
        />
      ) : (
        <div className={cn(isFetching && 'opacity-70')}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead className="text-center">Days</TableHead>
                <TableHead className="hidden lg:table-cell">Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((leave) => (
                <TableRow key={leave.id}>
                  <TableCell className="max-w-[220px]">
                    {leave.employee ? <EmployeeCell employee={leave.employee} subtitle={leave.employee.department} /> : <span className="text-slate-400">Removed employee</span>}
                  </TableCell>
                  <TableCell><StatusBadge status={leave.type} /></TableCell>
                  <TableCell className="whitespace-nowrap">{format.dateRange(leave.startDate, leave.endDate)}</TableCell>
                  <TableCell className="text-center font-medium">{leave.days}</TableCell>
                  <TableCell className="hidden max-w-[200px] truncate text-slate-500 lg:table-cell">{leave.reason || '—'}</TableCell>
                  <TableCell><StatusBadge status={leave.status} /></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      {isStaff && leave.status === 'Pending' && (
                        <>
                          <Button size="sm" variant="success" disabled={review.isPending} onClick={() => review.mutate({ id: leave.id, action: 'approve' })}>
                            <Check /> Approve
                          </Button>
                          <Button size="sm" variant="outline" className="text-red-600 hover:bg-red-50" disabled={review.isPending} onClick={() => review.mutate({ id: leave.id, action: 'reject' })}>
                            <X /> Reject
                          </Button>
                        </>
                      )}
                      {(isStaff || leave.status === 'Pending') && (
                        <Button size="icon-sm" variant="ghost" aria-label="Delete request" onClick={() => setCancelling(leave)}>
                          <Trash2 className="text-slate-400" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}
      <ConfirmDialog
        open={Boolean(cancelling)}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={isStaff ? 'Delete leave request?' : 'Cancel leave request?'}
        description="This request will be permanently removed."
        confirmLabel={isStaff ? 'Delete' : 'Cancel request'}
        destructive
        loading={remove.isPending}
        onConfirm={() => cancelling && remove.mutate(cancelling.id)}
      />
    </div>
  );
}

function BalanceBar({ label, value }: { label: LeaveType; value: LeaveBalance[LeaveType] }) {
  const pct = value.entitled ? Math.min(100, (value.used / value.entitled) * 100) : 0;
  const color = label === 'Annual' ? 'bg-blue-500' : label === 'Sick' ? 'bg-red-500' : 'bg-emerald-500';
  return (
    <div className="min-w-[120px]">
      <div className="mb-1 flex justify-between text-xs">
        <span className="font-medium text-slate-700">{value.remaining} left</span>
        <span className="text-slate-400">{value.used}/{value.entitled}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function BalancesTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['leave-balances'], queryFn: () => leaveApi.balances() });
  const rows = useMemo(() => {
    const term = search.toLowerCase();
    return (data ?? []).filter((r) => !term || `${r.employee.fullName} ${r.employee.department}`.toLowerCase().includes(term));
  }, [data, search]);
  const pageRows = rows.slice((page - 1) * 15, page * 15);

  return (
    <div className="card-surface">
      <div className="p-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search employee…" className="pl-9" />
        </div>
      </div>
      {isLoading ? (
        <TableSkeleton rows={8} columns={4} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No employees found" />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                {LEAVE_TYPES.map((t) => <TableHead key={t}>{t}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((r) => (
                <TableRow key={r.employee.id}>
                  <TableCell className="max-w-[240px]"><EmployeeCell employee={r.employee} subtitle={r.employee.department} /></TableCell>
                  {LEAVE_TYPES.map((t) => <TableCell key={t}><BalanceBar label={t} value={r.balance[t]} /></TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination meta={{ total: rows.length, page, limit: 15, totalPages: Math.ceil(rows.length / 15) }} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

function MyBalance() {
  const { data } = useQuery({ queryKey: ['leave-balance', 'me'], queryFn: () => leaveApi.myBalance() });
  if (!data) return null;
  return (
    <div className="mb-6 grid gap-4 sm:grid-cols-3">
      {LEAVE_TYPES.map((t) => (
        <MiniStat
          key={t}
          label={`${t} leave`}
          value={`${data[t].remaining} days`}
          hint={`${data[t].used} used of ${data[t].entitled}`}
          icon={t === 'Annual' ? CalendarDays : t === 'Sick' ? Clock : Check}
          tone={t === 'Annual' ? 'blue' : t === 'Sick' ? 'red' : 'green'}
        />
      ))}
    </div>
  );
}

export default function LeavesPage() {
  const { isStaff } = useAuth();
  const [newOpen, setNewOpen] = useDialogParam('new');

  return (
    <div>
      <PageHeader
        title="Leave Management"
        description={isStaff ? 'Review requests, track balances and plan coverage.' : 'Request time off and follow your requests.'}
        actions={<Button onClick={() => setNewOpen(true)}><Plus /> New Request</Button>}
      />
      {!isStaff && <MyBalance />}
      {isStaff ? (
        <Tabs defaultValue="requests">
          <TabsList>
            <TabsTrigger value="requests">Requests</TabsTrigger>
            <TabsTrigger value="balances">Leave balances</TabsTrigger>
          </TabsList>
          <TabsContent value="requests"><RequestsTab onNew={() => setNewOpen(true)} /></TabsContent>
          <TabsContent value="balances"><BalancesTab /></TabsContent>
        </Tabs>
      ) : (
        <RequestsTab onNew={() => setNewOpen(true)} />
      )}
      <LeaveRequestDialog open={newOpen} onOpenChange={setNewOpen} />
    </div>
  );
}
