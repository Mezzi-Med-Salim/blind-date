import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Banknote, CheckCheck, Download, FileText, Loader2, MinusCircle, MoreHorizontal, PlayCircle, PlusCircle, Search, Trash2, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { payrollApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog, EmployeeCell, EmptyState, ErrorState, MiniStat, PageHeader, Pagination, StatusBadge, TableSkeleton } from '@/components/common';
import { useDebounce } from '@/hooks/useDebounce';
import { useDialogParam } from '@/hooks/useDialogParam';
import { Exporter } from '@/lib/export';
import { cn, format, getErrorMessage, toMonthInput } from '@/lib/utils';
import type { Payroll, PayrollStatus } from '@/types';

function PayslipDialog({ payslip, onClose }: { payslip: Payroll | null; onClose: () => void }) {
  if (!payslip) return null;
  const name = payslip.employee?.fullName ?? 'Former employee';
  const downloadPdf = () => {
    const money = (n: number) => format.currencyPrecise(n);
    Exporter.downloadPdf(
      `payslip-${name.replace(/\s+/g, '-').toLowerCase()}-${payslip.month}`,
      `Payslip — ${format.month(payslip.month)}`,
      [
        {
          heading: 'Employee',
          rows: [
            { Field: 'Name', Value: name },
            { Field: 'Position', Value: payslip.employee?.position ?? '' },
            { Field: 'Department', Value: payslip.employee?.department ?? '' },
            { Field: 'Status', Value: payslip.status },
          ],
        },
        {
          heading: 'Earnings',
          rows: [{ Item: 'Base salary', Amount: money(payslip.base) }, ...payslip.breakdown.allowances.map((a) => ({ Item: a.name, Amount: money(a.amount) }))],
        },
        { heading: 'Deductions', rows: payslip.breakdown.deductions.map((d) => ({ Item: d.name, Amount: money(d.amount) })) },
        {
          heading: 'Summary',
          rows: [
            { Item: 'Gross pay', Amount: money(payslip.base + payslip.allowances) },
            { Item: 'Total deductions', Amount: money(payslip.deductions) },
            { Item: 'Net pay', Amount: money(payslip.net) },
          ],
        },
      ],
      `${name} · ${payslip.employee?.email ?? ''}`,
    );
    toast.success('Payslip downloaded');
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Payslip · {format.month(payslip.month)}</DialogTitle>
        </DialogHeader>
        {payslip.employee && <EmployeeCell employee={payslip.employee} subtitle={`${payslip.employee.position} · ${payslip.employee.department}`} />}
        <div className="space-y-4 text-sm">
          <section>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Earnings</p>
            <div className="space-y-1.5">
              <div className="flex justify-between"><span>Base salary</span><span className="font-medium">{format.currencyPrecise(payslip.base)}</span></div>
              {payslip.breakdown.allowances.map((a) => (
                <div key={a.name} className="flex justify-between text-slate-600"><span>{a.name}</span><span className="text-emerald-600">+{format.currencyPrecise(a.amount)}</span></div>
              ))}
            </div>
          </section>
          <section>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Deductions</p>
            <div className="space-y-1.5">
              {payslip.breakdown.deductions.length === 0 && <p className="text-slate-400">No deductions</p>}
              {payslip.breakdown.deductions.map((d) => (
                <div key={d.name} className="flex justify-between text-slate-600"><span>{d.name}</span><span className="text-red-500">−{format.currencyPrecise(d.amount)}</span></div>
              ))}
            </div>
          </section>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <span className="font-medium text-slate-700">Net pay</span>
            <span className="text-xl font-bold text-slate-900">{format.currencyPrecise(payslip.net)}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <StatusBadge status={payslip.status} />
            {payslip.paidAt && <span>Paid on {format.date(payslip.paidAt)}</span>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={downloadPdf}><FileText /> Download PDF</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function PayrollPage() {
  const { isStaff } = useAuth();
  const queryClient = useQueryClient();
  const currentMonth = toMonthInput();
  const [month, setMonth] = useState(isStaff ? currentMonth : '');
  const [status, setStatus] = useState<PayrollStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [runOpen, setRunOpen] = useDialogParam('run');
  const [runMonth, setRunMonth] = useState(currentMonth);
  const [payAllOpen, setPayAllOpen] = useState(false);
  const [viewing, setViewing] = useState<Payroll | null>(null);
  const [deleting, setDeleting] = useState<Payroll | null>(null);
  const debounced = useDebounce(search, 300);

  const monthsQuery = useQuery({ queryKey: ['payroll', 'months'], queryFn: () => payrollApi.months(), enabled: isStaff });
  const listQuery = useQuery({
    queryKey: ['payroll', 'list', month, status, debounced, page],
    queryFn: () => payrollApi.list({ month, status, search: debounced, page, limit: 10 }),
    placeholderData: keepPreviousData,
  });

  useEffect(() => setRunMonth(month || currentMonth), [month, currentMonth]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>([currentMonth, ...(monthsQuery.data ?? []).map((m) => m.month)]);
    return Array.from(set).sort().reverse();
  }, [monthsQuery.data, currentMonth]);
  const summary = monthsQuery.data?.find((m) => m.month === month);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['payroll'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const run = useMutation({
    mutationFn: (m: string) => payrollApi.run(m),
    onSuccess: (result) => {
      toast.success(`Payroll generated for ${format.month(result.month)}`, {
        description: `${result.processed} payslip(s), total net ${format.currency(result.totalNet)}${result.skippedPaid ? ` · ${result.skippedPaid} already paid` : ''}.`,
      });
      setMonth(result.month);
      setPage(1);
      setRunOpen(false);
      invalidate();
    },
    onError: (err) => toast.error('Payroll run failed', { description: getErrorMessage(err) }),
  });

  const payOne = useMutation({
    mutationFn: (id: string) => payrollApi.markPaid(id),
    onSuccess: (p) => {
      toast.success('Payslip marked as paid', { description: p.employee?.fullName });
      invalidate();
    },
    onError: (err) => toast.error('Could not update payslip', { description: getErrorMessage(err) }),
  });

  const payAll = useMutation({
    mutationFn: () => payrollApi.markMonthPaid(month),
    onSuccess: (r) => {
      toast.success('Payroll marked as paid', { description: `${r.updated} payslip(s) updated.` });
      setPayAllOpen(false);
      invalidate();
    },
    onError: (err) => toast.error('Could not update payroll', { description: getErrorMessage(err) }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => payrollApi.remove(id),
    onSuccess: () => {
      toast.success('Payslip deleted');
      setDeleting(null);
      invalidate();
    },
    onError: (err) => toast.error('Could not delete payslip', { description: getErrorMessage(err) }),
  });

  const exportCsv = async () => {
    try {
      const all = await payrollApi.list({ month, status, search: debounced, limit: 500 });
      Exporter.downloadCsv(
        `payroll-${month || 'all'}`,
        all.data.map((p) => ({
          Employee: p.employee?.fullName ?? '',
          Department: p.employee?.department ?? '',
          Month: p.month,
          Base: p.base,
          Allowances: p.allowances,
          Deductions: p.deductions,
          Net: p.net,
          Status: p.status,
        })),
      );
      toast.success(`Exported ${all.data.length} payslips`);
    } catch (err) {
      toast.error('Export failed', { description: getErrorMessage(err) });
    }
  };

  const data = listQuery.data;
  const unpaid = summary ? summary.count - summary.paid : 0;

  return (
    <div>
      <PageHeader
        title="Payroll"
        description={isStaff ? 'Generate monthly payroll, review payslips and export reports.' : 'Your payslips.'}
        actions={
          isStaff && (
            <>
              <Button variant="outline" onClick={exportCsv}><Download /> Export CSV</Button>
              {month && unpaid > 0 && (
                <Button variant="outline" onClick={() => setPayAllOpen(true)}><CheckCheck /> Mark month paid</Button>
              )}
              <Button onClick={() => setRunOpen(true)}><PlayCircle /> Run Payroll</Button>
            </>
          )
        }
      />

      {isStaff && month && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MiniStat label="Total net pay" value={summary ? format.currency(summary.net) : '—'} icon={Wallet} tone="blue" hint={format.month(month)} />
          <MiniStat label="Allowances" value={summary ? format.currency(summary.allowances) : '—'} icon={PlusCircle} tone="green" />
          <MiniStat label="Deductions" value={summary ? format.currency(summary.deductions) : '—'} icon={MinusCircle} tone="red" />
          <MiniStat label="Payslips" value={summary ? `${summary.paid} / ${summary.count} paid` : 'Not run yet'} icon={Users} tone="purple" />
        </div>
      )}

      <div className="card-surface">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[200px_170px_1fr]">
          {isStaff && (
            <Select value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }} aria-label="Month">
              <option value="">All months</option>
              {monthOptions.map((m) => <option key={m} value={m}>{format.month(m)}</option>)}
            </Select>
          )}
          <Select value={status} onChange={(e) => { setStatus(e.target.value as PayrollStatus | ''); setPage(1); }} aria-label="Status">
            <option value="">All statuses</option>
            <option value="Processed">Processed</option>
            <option value="Paid">Paid</option>
          </Select>
          {isStaff && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search employee…" className="pl-9" />
            </div>
          )}
        </div>

        {listQuery.isLoading ? (
          <TableSkeleton rows={8} columns={6} />
        ) : listQuery.isError ? (
          <ErrorState message={getErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            icon={Banknote}
            title={month ? `No payroll for ${format.month(month)} yet` : 'No payslips found'}
            description={isStaff ? 'Run payroll to generate payslips for every active employee.' : 'Your payslips will appear here once payroll is processed.'}
            action={isStaff && <Button onClick={() => setRunOpen(true)}><PlayCircle /> Run Payroll</Button>}
          />
        ) : (
          <div className={cn(listQuery.isFetching && 'opacity-70')}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  {!month && <TableHead>Month</TableHead>}
                  <TableHead className="text-right">Base</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Allowances</TableHead>
                  <TableHead className="hidden text-right md:table-cell">Deductions</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-[240px]">
                      {p.employee ? <EmployeeCell employee={p.employee} subtitle={p.employee.department} /> : <span className="text-slate-400">Former employee</span>}
                    </TableCell>
                    {!month && <TableCell className="whitespace-nowrap">{format.month(p.month)}</TableCell>}
                    <TableCell className="text-right">{format.currencyPrecise(p.base)}</TableCell>
                    <TableCell className="hidden text-right text-emerald-600 md:table-cell">+{format.currencyPrecise(p.allowances)}</TableCell>
                    <TableCell className="hidden text-right text-red-500 md:table-cell">−{format.currencyPrecise(p.deductions)}</TableCell>
                    <TableCell className="text-right font-semibold text-slate-900">{format.currencyPrecise(p.net)}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label="Payslip actions"><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setViewing(p)}><FileText /> View payslip</DropdownMenuItem>
                          {isStaff && p.status !== 'Paid' && (
                            <DropdownMenuItem onSelect={() => payOne.mutate(p.id)}><BadgeCheck /> Mark as paid</DropdownMenuItem>
                          )}
                          {isStaff && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => setDeleting(p)} className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500"><Trash2 /> Delete</DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )}
      </div>

      <Dialog open={runOpen} onOpenChange={setRunOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Run payroll</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Generates payslips for every employee active in the selected month using salary, allowances, taxes and attendance.
            Payslips already marked as paid are kept unchanged.
          </p>
          <Input type="month" value={runMonth} max={currentMonth} onChange={(e) => setRunMonth(e.target.value)} aria-label="Payroll month" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRunOpen(false)}>Cancel</Button>
            <Button onClick={() => run.mutate(runMonth)} disabled={run.isPending || !runMonth}>
              {run.isPending ? <Loader2 className="animate-spin" /> : <PlayCircle />} Generate payslips
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={payAllOpen}
        onOpenChange={setPayAllOpen}
        title={`Mark ${format.month(month || currentMonth)} as paid?`}
        description={`${unpaid} payslip(s) will be marked as paid.`}
        confirmLabel="Mark as paid"
        loading={payAll.isPending}
        onConfirm={() => payAll.mutate()}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete payslip?"
        description={`The ${deleting ? format.month(deleting.month) : ''} payslip for ${deleting?.employee?.fullName ?? 'this employee'} will be removed. You can regenerate it by running payroll again.`}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
      <PayslipDialog payslip={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
