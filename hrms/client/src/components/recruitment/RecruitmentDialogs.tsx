import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { candidateApi, positionApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/common';
import { StarRating } from '@/components/performance/ReviewFormDialog';
import { useDepartments } from '@/hooks/useLookups';
import { CANDIDATE_STAGES } from '@/lib/constants';
import { getErrorMessage } from '@/lib/utils';
import type { Candidate, CandidateStage, JobPosition, PositionInput, PositionStatus } from '@/types';

function useInvalidateRecruitment() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['positions'] });
    void queryClient.invalidateQueries({ queryKey: ['candidates'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
}

const EMPTY_POSITION: PositionInput = { title: '', department: '', status: 'Open', location: 'Remote', employmentType: 'Full-time', description: '' };

export function PositionDialog({ open, onOpenChange, position }: { open: boolean; onOpenChange: (o: boolean) => void; position?: JobPosition | null }) {
  const invalidate = useInvalidateRecruitment();
  const { data: departments = [] } = useDepartments();
  const [form, setForm] = useState<PositionInput>(EMPTY_POSITION);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(position ? { title: position.title, department: position.department, status: position.status, location: position.location ?? '', employmentType: position.employmentType ?? 'Full-time', description: position.description ?? '' } : EMPTY_POSITION);
  }, [open, position]);

  const mutation = useMutation({
    mutationFn: () => (position ? positionApi.update(position.id, form) : positionApi.create(form)),
    onSuccess: (saved) => {
      toast.success(position ? 'Position updated' : 'Position created', { description: saved.title });
      invalidate();
      onOpenChange(false);
    },
    onError: (err) => toast.error('Could not save position', { description: getErrorMessage(err) }),
  });

  const set = <K extends keyof PositionInput>(k: K, v: PositionInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (form.title.trim().length < 2) found.title = 'Title is required';
    if (!form.department) found.department = 'Select a department';
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{position ? 'Edit position' : 'New job position'}</DialogTitle>
          <DialogDescription>Open positions count towards the dashboard KPI.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Title" htmlFor="pos-title" error={errors.title} className="sm:col-span-2">
            <Input id="pos-title" value={form.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="Department" htmlFor="pos-dept" error={errors.department}>
            <Select id="pos-dept" value={form.department} onChange={(e) => set('department', e.target.value)}>
              <option value="">Select department</option>
              {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="Status" htmlFor="pos-status">
            <Select id="pos-status" value={form.status} onChange={(e) => set('status', e.target.value as PositionStatus)}>
              {(['Open', 'On Hold', 'Closed'] as PositionStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Location" htmlFor="pos-location">
            <Input id="pos-location" value={form.location} onChange={(e) => set('location', e.target.value)} />
          </Field>
          <Field label="Employment type" htmlFor="pos-type">
            <Select id="pos-type" value={form.employmentType} onChange={(e) => set('employmentType', e.target.value)}>
              {['Full-time', 'Part-time', 'Contract', 'Internship'].map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Description" htmlFor="pos-desc" className="sm:col-span-2">
            <Textarea id="pos-desc" value={form.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending && <Loader2 className="animate-spin" />} Save position</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface CandidateForm {
  name: string;
  email: string;
  phone: string;
  positionId: string;
  stage: CandidateStage;
  rating: number;
  notes: string;
}

export function CandidateDialog({
  open,
  onOpenChange,
  candidate,
  positions,
  defaultPositionId,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  candidate?: Candidate | null;
  positions: JobPosition[];
  defaultPositionId?: string;
  onDelete?: (c: Candidate) => void;
}) {
  const invalidate = useInvalidateRecruitment();
  const [form, setForm] = useState<CandidateForm>({ name: '', email: '', phone: '', positionId: '', stage: 'Applied', rating: 3, notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      candidate
        ? { name: candidate.name, email: candidate.email ?? '', phone: candidate.phone ?? '', positionId: candidate.position?.id ?? '', stage: candidate.stage, rating: candidate.rating ?? 0, notes: candidate.notes ?? '' }
        : { name: '', email: '', phone: '', positionId: defaultPositionId ?? positions.find((p) => p.status === 'Open')?.id ?? '', stage: 'Applied', rating: 3, notes: '' },
    );
  }, [open, candidate, defaultPositionId, positions]);

  const mutation = useMutation({
    mutationFn: () => (candidate ? candidateApi.update(candidate.id, form) : candidateApi.create(form)),
    onSuccess: (saved) => {
      toast.success(candidate ? 'Candidate updated' : 'Candidate added', { description: saved.name });
      invalidate();
      onOpenChange(false);
    },
    onError: (err) => toast.error('Could not save candidate', { description: getErrorMessage(err) }),
  });

  const set = <K extends keyof CandidateForm>(k: K, v: CandidateForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (form.name.trim().length < 2) found.name = 'Name is required';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) found.email = 'Enter a valid email';
    if (!form.positionId) found.positionId = 'Select a position';
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{candidate ? 'Candidate details' : 'Add candidate'}</DialogTitle>
          <DialogDescription>Drag cards between columns on the board to move candidates through the pipeline.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Full name" htmlFor="cand-name" error={errors.name} className="sm:col-span-2">
            <Input id="cand-name" value={form.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="cand-email" error={errors.email}>
            <Input id="cand-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="cand-phone">
            <Input id="cand-phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </Field>
          <Field label="Position" htmlFor="cand-pos" error={errors.positionId}>
            <Select id="cand-pos" value={form.positionId} onChange={(e) => set('positionId', e.target.value)}>
              <option value="">Select position</option>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.title}{p.status !== 'Open' ? ` (${p.status})` : ''}</option>)}
            </Select>
          </Field>
          <Field label="Stage" htmlFor="cand-stage">
            <Select id="cand-stage" value={form.stage} onChange={(e) => set('stage', e.target.value as CandidateStage)}>
              {CANDIDATE_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Rating" className="sm:col-span-2">
            <StarRating value={form.rating} onChange={(v) => set('rating', v)} />
          </Field>
          <Field label="Notes" htmlFor="cand-notes" className="sm:col-span-2">
            <Textarea id="cand-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
          <DialogFooter className="sm:col-span-2 sm:justify-between">
            {candidate && onDelete ? (
              <Button type="button" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => onDelete(candidate)}><Trash2 /> Delete</Button>
            ) : <span />}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={mutation.isPending}>{mutation.isPending && <Loader2 className="animate-spin" />} Save candidate</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
