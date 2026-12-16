import { CandidateStage, PositionStatus } from '../models';
import { RecruitmentService } from '../services/RecruitmentService';
import { BaseController } from './BaseController';

export class RecruitmentController extends BaseController {
  constructor(private readonly service: RecruitmentService) {
    super();
  }

  listPositions = this.handle(async (req, res) => {
    this.ok(res, await this.service.listPositions(this.query<{ status?: PositionStatus }>(req).status));
  });

  createPosition = this.handle(async (req, res) => {
    this.created(res, await this.service.createPosition(req.body), 'Position created');
  });

  updatePosition = this.handle(async (req, res) => {
    this.ok(res, await this.service.updatePosition(req.params.id, req.body), 'Position updated');
  });

  deletePosition = this.handle(async (req, res) => {
    await this.service.deletePosition(req.params.id);
    this.noContent(res);
  });

  listCandidates = this.handle(async (req, res) => {
    this.ok(res, await this.service.listCandidates(this.query<{ position?: string; stage?: CandidateStage }>(req)));
  });

  createCandidate = this.handle(async (req, res) => {
    this.created(res, await this.service.createCandidate(req.body), 'Candidate added');
  });

  updateCandidate = this.handle(async (req, res) => {
    this.ok(res, await this.service.updateCandidate(req.params.id, req.body), 'Candidate updated');
  });

  moveStage = this.handle(async (req, res) => {
    this.ok(res, await this.service.moveStage(req.params.id, req.body.stage), 'Candidate moved');
  });

  deleteCandidate = this.handle(async (req, res) => {
    await this.service.deleteCandidate(req.params.id);
    this.noContent(res);
  });
}
