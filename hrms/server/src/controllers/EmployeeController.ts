import { EmployeeListQuery, EmployeeService } from '../services/EmployeeService';
import { BaseController } from './BaseController';

export class EmployeeController extends BaseController {
  constructor(private readonly service: EmployeeService) {
    super();
  }

  list = this.handle(async (req, res) => {
    this.paginated(res, await this.service.list(this.query<EmployeeListQuery>(req)));
  });

  search = this.handle(async (req, res) => {
    const { q, limit } = this.query<{ q: string; limit?: number }>(req);
    this.ok(res, await this.service.search(q, limit));
  });

  getById = this.handle(async (req, res) => {
    this.ok(res, await this.service.getById(req.params.id));
  });

  create = this.handle(async (req, res) => {
    this.created(res, await this.service.create(req.body), 'Employee created');
  });

  update = this.handle(async (req, res) => {
    this.ok(res, await this.service.update(req.params.id, req.body), 'Employee updated');
  });

  remove = this.handle(async (req, res) => {
    await this.service.delete(req.params.id);
    this.noContent(res);
  });
}
