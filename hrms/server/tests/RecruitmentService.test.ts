import { RecruitmentService } from '../src/services/RecruitmentService';
import { JobPositionRepository } from '../src/repositories/JobPositionRepository';
import { CandidateRepository } from '../src/repositories/CandidateRepository';
import { ValidationError } from '../src/utils/errors';
import { fakeDoc, mockNotifications, mockOf } from './helpers';

function setup() {
  const positions = mockOf<JobPositionRepository>({
    findById: jest.fn(),
    update: jest.fn(async (_id, u) => fakeDoc(u.$set)),
    find: jest.fn().mockResolvedValue([]),
    delete: jest.fn(),
  });
  const candidates = mockOf<CandidateRepository>({
    findById: jest.fn(),
    update: jest.fn(),
    create: jest.fn(),
    deleteMany: jest.fn(),
    countByPosition: jest.fn().mockResolvedValue({}),
  });
  const notifications = mockNotifications();
  return { positions, candidates, notifications, service: new RecruitmentService(positions, candidates, notifications) };
}

describe('RecruitmentService', () => {
  it('announces a hire when a candidate moves to Hired', async () => {
    const { service, candidates, notifications } = setup();
    candidates.findById.mockResolvedValue(fakeDoc({ stage: 'Offer' }));
    candidates.update.mockResolvedValue(fakeDoc({ name: 'Jordan Blake', stage: 'Hired', position: { title: 'DevOps Engineer' } }));
    await service.moveStage('c1', 'Hired');
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'candidate.hired', message: 'Jordan Blake was hired as DevOps Engineer.' }),
    );
  });

  it('does not announce other stage moves', async () => {
    const { service, candidates, notifications } = setup();
    candidates.findById.mockResolvedValue(fakeDoc({ stage: 'Applied' }));
    candidates.update.mockResolvedValue(fakeDoc({ stage: 'Screening' }));
    await service.moveStage('c1', 'Screening');
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('stamps closedAt when a position is closed and clears it on reopen', async () => {
    const { service, positions } = setup();
    positions.findById.mockResolvedValueOnce(fakeDoc({ status: 'Open' }));
    await service.updatePosition('p1', { status: 'Closed' });
    expect(positions.update.mock.calls[0][1].$set.closedAt).toBeInstanceOf(Date);

    positions.findById.mockResolvedValueOnce(fakeDoc({ status: 'Closed' }));
    await service.updatePosition('p1', { status: 'Open' });
    expect(positions.update.mock.calls[1][1].$set.closedAt).toBeNull();
  });

  it('requires an existing position for new candidates and cascades deletes', async () => {
    const { service, positions, candidates } = setup();
    positions.findById.mockResolvedValueOnce(null);
    await expect(service.createCandidate({ name: 'X Y', positionId: 'missing' })).rejects.toBeInstanceOf(ValidationError);
    positions.delete.mockResolvedValueOnce(fakeDoc({}));
    await service.deletePosition('p1');
    expect(candidates.deleteMany).toHaveBeenCalledWith({ position: 'p1' });
  });
});
