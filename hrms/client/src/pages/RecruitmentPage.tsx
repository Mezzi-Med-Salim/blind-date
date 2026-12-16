import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Clock, MapPin, MoreHorizontal, Pencil, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { candidateApi, positionApi } from '@/api';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ConfirmDialog, DepartmentBadge, EmptyState, ErrorState, MiniStat, PageHeader, StatusBadge } from '@/components/common';
import { KanbanBoard } from '@/components/recruitment/KanbanBoard';
import { CandidateDialog, PositionDialog } from '@/components/recruitment/RecruitmentDialogs';
import { useDialogParam } from '@/hooks/useDialogParam';
import { format, getErrorMessage } from '@/lib/utils';
import type { Candidate, CandidateStage, JobPosition } from '@/types';

export default function RecruitmentPage() {
  const queryClient = useQueryClient();
  const [positionFilter, setPositionFilter] = useState('');
  const [newPositionOpen, setNewPositionOpen] = useDialogParam('newPosition');
  const [newCandidateOpen, setNewCandidateOpen] = useDialogParam('newCandidate');
  const [editingPosition, setEditingPosition] = useState<JobPosition | null>(null);
  const [deletingPosition, setDeletingPosition] = useState<JobPosition | null>(null);
  const [openCandidate, setOpenCandidate] = useState<Candidate | null>(null);
  const [deletingCandidate, setDeletingCandidate] = useState<Candidate | null>(null);

  const positionsQuery = useQuery({ queryKey: ['positions'], queryFn: () => positionApi.getAll() });
  const candidatesQuery = useQuery({
    queryKey: ['candidates', positionFilter],
    queryFn: () => candidateApi.getAll({ position: positionFilter }),
  });

  const positions = positionsQuery.data ?? [];
  const candidates = candidatesQuery.data ?? [];
  const openCount = positions.filter((p) => p.status === 'Open').length;
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['positions'] });
    void queryClient.invalidateQueries({ queryKey: ['candidates'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const move = useMutation({
    mutationFn: ({ candidate, stage }: { candidate: Candidate; stage: CandidateStage }) => candidateApi.moveStage(candidate.id, stage),
    onMutate: async ({ candidate, stage }) => {
      const key = ['candidates', positionFilter];
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Candidate[]>(key);
      queryClient.setQueryData<Candidate[]>(key, (old) => old?.map((c) => (c.id === candidate.id ? { ...c, stage } : c)));
      return { previous, key };
    },
    onSuccess: (c) => {
      if (c.stage === 'Hired') toast.success(`${c.name} hired! 🎉`, { description: c.position?.title });
      else toast.success(`Moved to ${c.stage}`, { description: c.name });
    },
    onError: (err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(context.key, context.previous);
      toast.error('Could not move candidate', { description: getErrorMessage(err) });
    },
    onSettled: invalidate,
  });

  const removePosition = useMutation({
    mutationFn: (id: string) => positionApi.remove(id),
    onSuccess: () => {
      toast.success('Position deleted');
      setDeletingPosition(null);
      if (deletingPosition?.id === positionFilter) setPositionFilter('');
      invalidate();
    },
    onError: (err) => toast.error('Could not delete position', { description: getErrorMessage(err) }),
  });

  const removeCandidate = useMutation({
    mutationFn: (id: string) => candidateApi.remove(id),
    onSuccess: () => {
      toast.success('Candidate deleted');
      setDeletingCandidate(null);
      setOpenCandidate(null);
      invalidate();
    },
    onError: (err) => toast.error('Could not delete candidate', { description: getErrorMessage(err) }),
  });

  const inPipeline = candidates.filter((c) => c.stage !== 'Hired').length;
  const hired = candidates.filter((c) => c.stage === 'Hired').length;
  const offers = candidates.filter((c) => c.stage === 'Offer').length;

  return (
    <div>
      <PageHeader
        title="Recruitment"
        description="Manage open positions and move candidates through the hiring pipeline."
        actions={
          <>
            <Button variant="outline" onClick={() => setNewPositionOpen(true)}><Briefcase /> New Position</Button>
            <Button onClick={() => setNewCandidateOpen(true)} disabled={positions.length === 0}><UserPlus /> Add Candidate</Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label="Open positions" value={openCount} icon={Briefcase} tone="purple" />
        <MiniStat label="In pipeline" value={inPipeline} icon={Users} tone="blue" />
        <MiniStat label="Offers out" value={offers} icon={Clock} tone="orange" />
        <MiniStat label="Hired" value={hired} icon={UserPlus} tone="green" />
      </div>

      <Tabs defaultValue="pipeline">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="positions">Positions ({positions.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline">
          <div className="card-surface p-4">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Select value={positionFilter} onChange={(e) => setPositionFilter(e.target.value)} className="sm:w-72" aria-label="Filter by position">
                <option value="">All positions</option>
                {positions.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.department}</option>)}
              </Select>
              <p className="text-xs text-slate-500">Drag a card by its handle to change its stage.</p>
            </div>
            {candidatesQuery.isLoading ? (
              <div className="flex gap-3 overflow-hidden">
                {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-80 w-72 shrink-0 rounded-2xl lg:flex-1" />)}
              </div>
            ) : candidatesQuery.isError ? (
              <ErrorState message={getErrorMessage(candidatesQuery.error)} onRetry={() => candidatesQuery.refetch()} />
            ) : candidates.length === 0 ? (
              <EmptyState icon={Users} title="No candidates yet" description="Add candidates to start building your pipeline." action={<Button onClick={() => setNewCandidateOpen(true)} disabled={positions.length === 0}><Plus /> Add Candidate</Button>} />
            ) : (
              <KanbanBoard candidates={candidates} onMove={(candidate, stage) => move.mutate({ candidate, stage })} onOpen={setOpenCandidate} />
            )}
          </div>
        </TabsContent>

        <TabsContent value="positions">
          {positionsQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
            </div>
          ) : positionsQuery.isError ? (
            <div className="card-surface"><ErrorState message={getErrorMessage(positionsQuery.error)} onRetry={() => positionsQuery.refetch()} /></div>
          ) : positions.length === 0 ? (
            <div className="card-surface"><EmptyState icon={Briefcase} title="No positions" description="Create a job position to start hiring." action={<Button onClick={() => setNewPositionOpen(true)}><Plus /> New Position</Button>} /></div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {positions.map((p) => (
                <div key={p.id} className="card-surface flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-slate-900">{p.title}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2"><DepartmentBadge name={p.department} /><StatusBadge status={p.status} /></div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Position actions"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setEditingPosition(p)}><Pencil /> Edit</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setPositionFilter(p.id)}><Users /> Show pipeline</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => setDeletingPosition(p)} className="text-red-600 focus:bg-red-50 [&_svg]:text-red-500"><Trash2 /> Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {p.description && <p className="mt-3 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{p.location}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{p.employmentType}</span>
                    <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{p.candidateCount ?? 0} candidates</span>
                    <span>Opened {format.date(p.openedAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <PositionDialog open={newPositionOpen} onOpenChange={setNewPositionOpen} />
      <PositionDialog open={Boolean(editingPosition)} onOpenChange={(o) => !o && setEditingPosition(null)} position={editingPosition} />
      <CandidateDialog open={newCandidateOpen} onOpenChange={setNewCandidateOpen} positions={positions} defaultPositionId={positionFilter || undefined} />
      <CandidateDialog
        open={Boolean(openCandidate)}
        onOpenChange={(o) => !o && setOpenCandidate(null)}
        candidate={openCandidate}
        positions={positions}
        onDelete={(c) => setDeletingCandidate(c)}
      />
      <ConfirmDialog
        open={Boolean(deletingPosition)}
        onOpenChange={(o) => !o && setDeletingPosition(null)}
        title="Delete position?"
        description={`"${deletingPosition?.title}" and its ${deletingPosition?.candidateCount ?? 0} candidate(s) will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        loading={removePosition.isPending}
        onConfirm={() => deletingPosition && removePosition.mutate(deletingPosition.id)}
      />
      <ConfirmDialog
        open={Boolean(deletingCandidate)}
        onOpenChange={(o) => !o && setDeletingCandidate(null)}
        title="Delete candidate?"
        description={`${deletingCandidate?.name} will be removed from the pipeline.`}
        confirmLabel="Delete"
        destructive
        loading={removeCandidate.isPending}
        onConfirm={() => deletingCandidate && removeCandidate.mutate(deletingCandidate.id)}
      />
    </div>
  );
}
