import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, ClipboardList, MoreHorizontal, Pencil, Plus, Target, Trash2, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { performanceApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog, EmployeeCell, EmptyState, ErrorState, MiniStat, PageHeader, Pagination, TableSkeleton } from '@/components/common';
import { ReviewFormDialog, StarRating } from '@/components/performance/ReviewFormDialog';
import { cn, getErrorMessage } from '@/lib/utils';
import type { Review } from '@/types';

const RATING_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#22C55E', '#2563EB'];

export default function PerformancePage() {
  const { isStaff } = useAuth();
  const queryClient = useQueryClient();
  const [cycle, setCycle] = useState('');
  const [minRating, setMinRating] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState<Review | null>(null);

  const cyclesQuery = useQuery({ queryKey: ['performance', 'cycles'], queryFn: () => performanceApi.cycles(), enabled: isStaff });
  useEffect(() => {
    if (isStaff && !cycle && cyclesQuery.data?.latest) setCycle(cyclesQuery.data.latest);
  }, [cyclesQuery.data, cycle, isStaff]);

  const listQuery = useQuery({
    queryKey: ['performance', 'list', cycle, minRating, page],
    queryFn: () => performanceApi.list({ cycle, minRating, page, limit: 12 }),
    placeholderData: keepPreviousData,
    enabled: !isStaff || Boolean(cycle) || cyclesQuery.isFetched,
  });

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['performance'] });

  const toggleGoal = useMutation({
    mutationFn: ({ review, index }: { review: Review; index: number }) =>
      performanceApi.update(review.id, { goals: review.goals.map((g, i) => (i === index ? { ...g, completed: !g.completed } : g)) }),
    onSuccess: (r) => {
      toast.success('Goal updated', { description: r.employee?.fullName });
      invalidate();
    },
    onError: (err) => toast.error('Could not update goal', { description: getErrorMessage(err) }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => performanceApi.remove(id),
    onSuccess: () => {
      toast.success('Review deleted');
      setDeleting(null);
      invalidate();
    },
    onError: (err) => toast.error('Could not delete review', { description: getErrorMessage(err) }),
  });

  const cycles = cyclesQuery.data?.cycles ?? [];
  const selected = cycles.find((c) => c.cycle === cycle);
  const distribution = [1, 2, 3, 4, 5].map((r) => ({ rating: `${r}★`, count: cyclesQuery.data?.distribution[r] ?? 0 }));
  const data = listQuery.data;

  return (
    <div>
      <PageHeader
        title="Performance"
        description={isStaff ? 'Review cycles, ratings and goals across the organization.' : 'Your reviews and goals.'}
        actions={isStaff && <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> New Review</Button>}
      />

      {isStaff && (
        <div className="mb-6 grid gap-6 xl:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-3 xl:col-span-2 xl:grid-cols-1">
            <MiniStat label="Review cycles" value={cycles.length} icon={ClipboardList} tone="blue" hint={cyclesQuery.data?.latest ? `Latest: ${cyclesQuery.data.latest}` : undefined} />
            <MiniStat label={`Reviews in ${cycle || '—'}`} value={selected?.count ?? 0} icon={Target} tone="purple" />
            <MiniStat label="Average rating" value={selected ? `${selected.averageRating.toFixed(2)} / 5` : '—'} icon={Award} tone="orange" />
          </div>
          <Card className="xl:col-span-1">
            <CardHeader><CardTitle>Rating distribution · {cyclesQuery.data?.latest ?? ''}</CardTitle></CardHeader>
            <CardContent>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distribution} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="#E2E8F0" />
                    <XAxis dataKey="rating" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748B' }} allowDecimals={false} />
                    <Tooltip cursor={{ fill: '#F1F5F9' }} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="count" name="Employees" radius={[6, 6, 0, 0]}>
                      {distribution.map((_, i) => <Cell key={i} fill={RATING_COLORS[i]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="card-surface">
        {isStaff && (
          <div className="flex flex-col gap-3 p-4 sm:flex-row">
            <Select value={cycle} onChange={(e) => { setCycle(e.target.value); setPage(1); }} className="sm:w-48" aria-label="Cycle">
              <option value="">All cycles</option>
              {cycles.map((c) => <option key={c.cycle} value={c.cycle}>{c.cycle}</option>)}
            </Select>
            <Select value={minRating} onChange={(e) => { setMinRating(e.target.value); setPage(1); }} className="sm:w-48" aria-label="Minimum rating">
              <option value="">Any rating</option>
              {[5, 4, 3, 2].map((r) => <option key={r} value={r}>{r}★ and above</option>)}
            </Select>
          </div>
        )}

        {listQuery.isLoading || (isStaff && cyclesQuery.isLoading) ? (
          <TableSkeleton rows={6} columns={4} />
        ) : listQuery.isError ? (
          <ErrorState message={getErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
        ) : !data || data.data.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No reviews found"
            description={isStaff ? 'Create a review to start tracking performance for this cycle.' : 'Your manager has not published a review yet.'}
            action={isStaff && <Button onClick={() => setFormOpen(true)}><Plus /> New Review</Button>}
          />
        ) : (
          <>
            <div className="grid gap-4 p-4 pt-0 md:grid-cols-2 xl:grid-cols-3">
              {data.data.map((r) => {
                const done = r.goals.filter((g) => g.completed).length;
                const pct = r.goals.length ? Math.round((done / r.goals.length) * 100) : 0;
                return (
                  <div key={r.id} className={cn('flex flex-col rounded-2xl border p-4', !isStaff && 'mt-4')}>
                    <div className="flex items-start justify-between gap-2">
                      {r.employee ? <EmployeeCell employee={r.employee} subtitle={`${r.employee.department} · ${r.cycle}`} /> : <span className="text-slate-400">{r.cycle}</span>}
                      {isStaff && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label="Review actions"><MoreHorizontal /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => { setEditing(r); setFormOpen(true); }}><Pencil /> Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => setDeleting(r)} className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500"><Trash2 /> Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <StarRating value={r.rating} size="sm" />
                      <span className="text-sm font-medium text-slate-700">{r.rating}.0</span>
                    </div>
                    {r.comments && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{r.comments}</p>}
                    <div className="mt-3">
                      <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                        <span>Goals</span>
                        <span>{done}/{r.goals.length} done</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                      <ul className="mt-3 space-y-1.5">
                        {r.goals.map((g, i) => (
                          <li key={`${g.title}-${i}`}>
                            <label className={cn('flex items-start gap-2 text-sm', isStaff && 'cursor-pointer')}>
                              <input
                                type="checkbox"
                                checked={g.completed}
                                disabled={!isStaff || toggleGoal.isPending}
                                onChange={() => toggleGoal.mutate({ review: r, index: i })}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-primary"
                              />
                              <span className={g.completed ? 'text-slate-400 line-through' : 'text-slate-700'}>{g.title}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
            <Pagination meta={data.meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <ReviewFormDialog open={formOpen} onOpenChange={(o) => { setFormOpen(o); if (!o) setEditing(null); }} review={editing} cycles={cycles.map((c) => c.cycle)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete review?"
        description={`The ${deleting?.cycle} review for ${deleting?.employee?.fullName ?? 'this employee'} will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
