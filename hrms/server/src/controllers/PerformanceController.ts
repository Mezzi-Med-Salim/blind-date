import { PerformanceService, ReviewListQuery } from '../services/PerformanceService';
import { BaseController } from './BaseController';

export class PerformanceController extends BaseController {
  constructor(private readonly service: PerformanceService) {
    super();
  }

  list = this.handle(async (req, res) => {
    this.paginated(res, await this.service.list(this.query<ReviewListQuery>(req), this.currentUser(req)));
  });

  cycles = this.handle(async (_req, res) => {
    this.ok(res, await this.service.cycles());
  });

  getById = this.handle(async (req, res) => {
    this.ok(res, await this.service.getById(req.params.id));
  });

  create = this.handle(async (req, res) => {
    this.created(res, await this.service.create(req.body), 'Review created');
  });

  update = this.handle(async (req, res) => {
    this.ok(res, await this.service.update(req.params.id, req.body), 'Review updated');
  });

  remove = this.handle(async (req, res) => {
    await this.service.delete(req.params.id);
    this.noContent(res);
  });
}
