import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { GripVertical, Mail, Star } from 'lucide-react';
import { CANDIDATE_STAGES, STAGE_COLORS } from '@/lib/constants';
import { cn, format } from '@/lib/utils';
import type { Candidate, CandidateStage } from '@/types';

function CandidateCard({ candidate, onOpen, dragging = false }: { candidate: Candidate; onOpen?: () => void; dragging?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: candidate.id, data: { stage: candidate.stage } });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'group rounded-xl border bg-white p-3 shadow-sm transition',
        isDragging && !dragging && 'opacity-40',
        dragging && 'rotate-2 shadow-xl ring-2 ring-primary/30',
      )}
    >
      <div className="flex items-start gap-2">
        <button
          {...listeners}
          {...attributes}
          className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-slate-300 hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing"
          aria-label={`Drag ${candidate.name}`}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button onClick={onOpen} className="min-w-0 flex-1 text-left">
          <p className="truncate text-sm font-semibold text-slate-900">{candidate.name}</p>
          <p className="truncate text-xs text-slate-500">{candidate.position?.title ?? 'Unknown position'}</p>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={cn('h-3 w-3', i < (candidate.rating ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-200')} />
              ))}
            </span>
            {candidate.updatedAt && <span>{format.shortDate(candidate.updatedAt)}</span>}
          </div>
          {candidate.email && (
            <p className="mt-1.5 flex items-center gap-1 truncate text-xs text-slate-400"><Mail className="h-3 w-3" />{candidate.email}</p>
          )}
        </button>
      </div>
    </div>
  );
}

function Column({ stage, candidates, onOpen }: { stage: CandidateStage; candidates: Candidate[]; onOpen: (c: Candidate) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  return (
    <div className="flex w-72 shrink-0 flex-col rounded-2xl bg-slate-100/80 lg:w-auto lg:min-w-0 lg:flex-1">
      <div className="flex items-center justify-between px-3 py-3">
        <div className="flex items-center gap-2">
          <span className={cn('h-2.5 w-2.5 rounded-full', STAGE_COLORS[stage])} />
          <h4 className="text-sm font-semibold text-slate-700">{stage}</h4>
        </div>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">{candidates.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn('flex min-h-[200px] flex-1 flex-col gap-2 rounded-b-2xl p-2 pt-0 transition-colors', isOver && 'bg-blue-100/60 ring-2 ring-inset ring-primary/30')}
      >
        {candidates.map((c) => <CandidateCard key={c.id} candidate={c} onOpen={() => onOpen(c)} />)}
        {candidates.length === 0 && (
          <p className="rounded-xl border-2 border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400">Drop candidates here</p>
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({
  candidates,
  onMove,
  onOpen,
}: {
  candidates: Candidate[];
  onMove: (candidate: Candidate, stage: CandidateStage) => void;
  onOpen: (candidate: Candidate) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const active = candidates.find((c) => c.id === activeId) ?? null;

  const onDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));
  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const stage = event.over?.id as CandidateStage | undefined;
    const candidate = candidates.find((c) => c.id === event.active.id);
    if (candidate && stage && stage !== candidate.stage) onMove(candidate, stage);
  };

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {CANDIDATE_STAGES.map((stage) => (
          <Column key={stage} stage={stage} candidates={candidates.filter((c) => c.stage === stage)} onOpen={onOpen} />
        ))}
      </div>
      <DragOverlay>{active ? <CandidateCard candidate={active} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}
