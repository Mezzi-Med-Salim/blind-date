import { FilterQuery, HydratedDocument } from 'mongoose';
import { CandidateStage, ICandidate, IJobPosition, PositionStatus } from '../models';
import { JobPositionRepository } from '../repositories/JobPositionRepository';
import { CandidateRepository } from '../repositories/CandidateRepository';
import { NotificationService } from './NotificationService';
import { NotFoundError, ValidationError } from '../utils/errors';

export interface PositionInput {
  title: string;
  department: string;
  status?: PositionStatus;
  location?: string;
  employmentType?: string;
  description?: string;
}

export interface CandidateInput {
  name: string;
  email?: string;
  phone?: string;
  positionId: string;
  stage?: CandidateStage;
  rating?: number;
  notes?: string;
}

export class RecruitmentService {
  constructor(
    private readonly positions: JobPositionRepository,
    private readonly candidates: CandidateRepository,
    private readonly notifications: NotificationService,
  ) {}

  async listPositions(status?: PositionStatus) {
    const filter: FilterQuery<IJobPosition> = status ? { status } : {};
    const [positions, counts] = await Promise.all([
      this.positions.find(filter, { sort: { status: -1, openedAt: -1 } }),
      this.candidates.countByPosition(),
    ]);
    return positions.map((p) => ({ ...p.toJSON(), candidateCount: counts[p.id] ?? 0 }));
  }

  async createPosition(input: PositionInput): Promise<HydratedDocument<IJobPosition>> {
    const status = input.status ?? 'Open';
    return this.positions.create({
      ...input,
      status,
      openedAt: new Date(),
      closedAt: status === 'Closed' ? new Date() : null,
    });
  }

  async updatePosition(id: string, input: Partial<PositionInput>): Promise<HydratedDocument<IJobPosition>> {
    const current = await this.positions.findById(id);
    if (!current) throw new NotFoundError('Position');
    const update: Partial<IJobPosition> = { ...input };
    if (input.status === 'Closed' && current.status !== 'Closed') update.closedAt = new Date();
    if (input.status && input.status !== 'Closed' && current.status === 'Closed') update.closedAt = null;
    const updated = await this.positions.update(id, { $set: update });
    if (!updated) throw new NotFoundError('Position');
    return updated;
  }

  async deletePosition(id: string): Promise<void> {
    const deleted = await this.positions.delete(id);
    if (!deleted) throw new NotFoundError('Position');
    await this.candidates.deleteMany({ position: id });
  }

  async listCandidates(query: { position?: string; stage?: CandidateStage }) {
    const filter: FilterQuery<ICandidate> = {};
    if (query.position) filter.position = query.position;
    if (query.stage) filter.stage = query.stage;
    return this.candidates.find(filter, { sort: { updatedAt: -1 }, populate: 'position' });
  }

  async createCandidate(input: CandidateInput): Promise<HydratedDocument<ICandidate>> {
    const position = await this.positions.findById(input.positionId);
    if (!position) throw new ValidationError('Position does not exist');
    const { positionId, ...rest } = input;
    const candidate = await this.candidates.create({ ...rest, position: position._id, stage: input.stage ?? 'Applied' });
    return (await this.candidates.findById(candidate.id, 'position')) as HydratedDocument<ICandidate>;
  }

  async updateCandidate(id: string, input: Partial<CandidateInput>): Promise<HydratedDocument<ICandidate>> {
    const { positionId, ...rest } = input;
    const update: Partial<ICandidate> = { ...rest };
    if (positionId) {
      const position = await this.positions.findById(positionId);
      if (!position) throw new ValidationError('Position does not exist');
      update.position = position._id;
    }
    const before = await this.candidates.findById(id);
    if (!before) throw new NotFoundError('Candidate');
    const updated = await this.candidates.update(id, { $set: update }, 'position');
    if (!updated) throw new NotFoundError('Candidate');
    if (input.stage === 'Hired' && before.stage !== 'Hired') await this.announceHire(updated);
    return updated;
  }

  async moveStage(id: string, stage: CandidateStage): Promise<HydratedDocument<ICandidate>> {
    return this.updateCandidate(id, { stage });
  }

  async deleteCandidate(id: string): Promise<void> {
    const deleted = await this.candidates.delete(id);
    if (!deleted) throw new NotFoundError('Candidate');
  }

  private async announceHire(candidate: HydratedDocument<ICandidate>): Promise<void> {
    const position = candidate.position as unknown as { title?: string } | null;
    await this.notifications.notify({
      type: 'candidate.hired',
      title: 'Candidate hired',
      message: `${candidate.name} was hired${position?.title ? ` as ${position.title}` : ''}.`,
      level: 'success',
      audience: ['Admin', 'HR'],
      link: '/recruitment',
    });
  }
}
