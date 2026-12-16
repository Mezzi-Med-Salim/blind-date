import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { leaveApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/common';
import { useEmployeeOptions } from '@/hooks/useLookups';
import { LEAVE_TYPES } from '@/lib/constants';
import { getErrorMessage, toDateInput } from '@/lib/utils';
import type { LeaveType } from '@/types';

function workingDays(start: string, end: string): number {
  if (!start || !end || end < start) return 0;
  let count = 0;
  for (let d = new Date(`${start}T00:00:00Z`); d <= new Date(`${end}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

export function LeaveRequestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const { isStaff } = useAuth();
  const { data: employees = [] } = useEmployeeOptions();
  const [employeeId, setEmployeeId] = useState('');
  const [type, setType] = useState<LeaveType>('Annual');
  const [startDate, setStartDate] = useState(toDateInput());
  const [endDate, setEndDate] = useState(toDateInput());
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setEmployeeId('');
    setType('Annual');
    setStartDate(toDateInput());
    setEndDate(toDateInput());
    setReason('');
    setErrors({});
  }, [open]);

  const balanceQuery = useQuery({
    queryKey: ['leave-balance', isStaff ? employeeId : 'me'],
    queryFn: () => (isStaff ? leaveApi.balanceFor(employeeId) : leaveApi.myBalance()),
    enabled: open && (!isStaff || Boolean(employeeId)),
  });
  const days = useMemo(() => workingDays(startDate, endDate), [startDate, endDate]);
  const remaining = balanceQuery.data?.[type]?.remaining;

  const mutation = useMutation({
    mutationFn: () => leaveApi.create({ employeeId: isStaff ? employeeId : undefined, type, startDate, endDate, reason }),
    onSuccess: (leave) => {
      toast.success('Leave request submitted', { description: `${leave.days} day(s) of ${leave.type} leave are pending approval.` });
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      onOpenChange(false);
    },
    onError: (err) => toast.error('Could not submit request', { description: getErrorMessage(err) }),
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (isStaff && !employeeId) found.employeeId = 'Select an employee';
    if (!startDate) found.startDate = 'Start date is required';
    if (!endDate) found.endDate = 'End date is required';
    else if (endDate < startDate) found.endDate = 'End date must be on or after the start date';
    else if (days === 0) found.endDate = 'The range only contains weekend days';
    if (remaining !== undefined && days > remaining) found.type = `Only ${remaining} day(s) of ${type} leave remaining`;
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New leave request</DialogTitle>
          <DialogDescription>Requests are sent to HR for approval. Weekends are not counted.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          {isStaff && (
            <Field label="Employee" htmlFor="leave-employee" error={errors.employeeId}>
              <Select id="leave-employee" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Select employee</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.fullName} — {e.department}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Leave type" htmlFor="leave-type" error={errors.type}>
            <Select id="leave-type" value={type} onChange={(e) => setType(e.target.value as LeaveType)}>
              {LEAVE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}{balanceQuery.data ? ` (${balanceQuery.data[t].remaining} days left)` : ''}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="leave-start" error={errors.startDate}>
              <Input id="leave-start" type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); if (endDate < e.target.value) setEndDate(e.target.value); }} />
            </Field>
            <Field label="End date" htmlFor="leave-end" error={errors.endDate}>
              <Input id="leave-end" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
            </Field>
          </div>
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{days}</span> working day{days === 1 ? '' : 's'} requested
            {remaining !== undefined && <> · {remaining} {type} day{remaining === 1 ? '' : 's'} available</>}
          </p>
          <Field label="Reason (optional)" htmlFor="leave-reason">
            <Textarea id="leave-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="e.g. Family vacation" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} Submit request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
