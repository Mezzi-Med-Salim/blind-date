import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { performanceApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/common';
import { useEmployeeOptions } from '@/hooks/useLookups';
import { cn, getErrorMessage } from '@/lib/utils';
import type { Goal, Review } from '@/types';

export function currentCycle(date = new Date()): string {
  return `${date.getFullYear()} ${date.getMonth() < 6 ? 'H1' : 'H2'}`;
}

export function StarRating({ value, onChange, size = 'md' }: { value: number; onChange?: (v: number) => void; size?: 'sm' | 'md' }) {
  const [hover, setHover] = useState(0);
  const cls = size === 'sm' ? 'h-4 w-4' : 'h-6 w-6';
  return (
    <div className="flex items-center gap-0.5" onMouseLeave={() => setHover(0)} role={onChange ? 'radiogroup' : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= (hover || value);
        const star = <Star className={cn(cls, filled ? 'fill-amber-400 text-amber-400' : 'text-slate-200')} />;
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onMouseEnter={() => setHover(n)} onClick={() => onChange(n)} className="rounded p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </div>
  );
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  review?: Review | null;
  cycles: string[];
}

export function ReviewFormDialog({ open, onOpenChange, review, cycles }: Props) {
  const queryClient = useQueryClient();
  const { data: employees = [] } = useEmployeeOptions();
  const [employeeId, setEmployeeId] = useState('');
  const [cycle, setCycle] = useState(currentCycle());
  const [rating, setRating] = useState(3);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [newGoal, setNewGoal] = useState('');
  const [comments, setComments] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isEdit = Boolean(review);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setNewGoal('');
    setEmployeeId(review?.employee?.id ?? '');
    setCycle(review?.cycle ?? currentCycle());
    setRating(review?.rating ?? 3);
    setGoals(review?.goals.map((g) => ({ ...g })) ?? []);
    setComments(review?.comments ?? '');
  }, [open, review]);

  const mutation = useMutation({
    mutationFn: () =>
      review
        ? performanceApi.update(review.id, { cycle, rating, goals, comments })
        : performanceApi.create({ employeeId, cycle, rating, goals, comments }),
    onSuccess: (saved) => {
      toast.success(isEdit ? 'Review updated' : 'Review created', { description: `${saved.employee?.fullName ?? ''} · ${saved.cycle}` });
      void queryClient.invalidateQueries({ queryKey: ['performance'] });
      onOpenChange(false);
    },
    onError: (err) => toast.error('Could not save review', { description: getErrorMessage(err) }),
  });

  const addGoal = () => {
    const title = newGoal.trim();
    if (!title) return;
    setGoals((g) => [...g, { title, completed: false }]);
    setNewGoal('');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!isEdit && !employeeId) found.employeeId = 'Select an employee';
    if (!/^\d{4} H[12]$/.test(cycle.trim()) && cycle.trim().length < 2) found.cycle = 'Enter a review cycle, e.g. 2026 H2';
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit review' : 'New performance review'}</DialogTitle>
          <DialogDescription>Rate the employee from 1 to 5 and track their goals for the cycle.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          {isEdit ? (
            <p className="text-sm font-medium text-slate-900">{review?.employee?.fullName}</p>
          ) : (
            <Field label="Employee" htmlFor="review-employee" error={errors.employeeId}>
              <Select id="review-employee" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Select employee</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} — {e.department}</option>)}
              </Select>
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Review cycle" htmlFor="review-cycle" error={errors.cycle}>
              <Input id="review-cycle" list="cycle-options" value={cycle} onChange={(e) => setCycle(e.target.value)} placeholder="2026 H2" />
              <datalist id="cycle-options">
                {Array.from(new Set([currentCycle(), ...cycles])).map((c) => <option key={c} value={c} />)}
              </datalist>
            </Field>
            <Field label="Rating">
              <div className="flex h-10 items-center gap-3">
                <StarRating value={rating} onChange={setRating} />
                <span className="text-sm text-slate-500">{rating}/5</span>
              </div>
            </Field>
          </div>
          <Field label="Goals">
            <div className="space-y-2">
              {goals.length === 0 && <p className="text-sm text-slate-400">No goals yet.</p>}
              {goals.map((goal, index) => (
                <div key={index} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                  <input
                    type="checkbox"
                    checked={goal.completed}
                    onChange={(e) => setGoals((g) => g.map((x, i) => (i === index ? { ...x, completed: e.target.checked } : x)))}
                    className="h-4 w-4 rounded border-slate-300 accent-primary"
                    aria-label={`Mark "${goal.title}" completed`}
                  />
                  <span className={cn('flex-1 text-sm', goal.completed && 'text-slate-400 line-through')}>{goal.title}</span>
                  <button type="button" onClick={() => setGoals((g) => g.filter((_, i) => i !== index))} className="text-slate-400 hover:text-red-500" aria-label="Remove goal">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input value={newGoal} onChange={(e) => setNewGoal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addGoal(); } }} placeholder="Add a goal…" />
                <Button type="button" variant="outline" onClick={addGoal}><Plus /> Add</Button>
              </div>
            </div>
          </Field>
          <Field label="Comments" htmlFor="review-comments">
            <Textarea id="review-comments" value={comments} onChange={(e) => setComments(e.target.value)} maxLength={2000} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} {isEdit ? 'Save changes' : 'Create review'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
