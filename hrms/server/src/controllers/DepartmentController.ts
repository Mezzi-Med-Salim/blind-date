import { DepartmentService } from '../services/DepartmentService';
import { BaseController } from './BaseController';

export class DepartmentController extends BaseController {
  constructor(private readonly service: DepartmentService) {
    super();
  }

  list = this.handle(async (_req, res) => {
    this.ok(res, await this.service.list());
  });

  getById = this.handle(async (req, res) => {
    this.ok(res, await this.service.getById(req.params.id));
  });

  create = this.handle(async (req, res) => {
    this.created(res, await this.service.create(req.body), 'Department created');
  });

  update = this.handle(async (req, res) => {
    this.ok(res, await this.service.update(req.params.id, req.body), 'Department updated');
  });

  remove = this.handle(async (req, res) => {
    await this.service.delete(req.params.id);
    this.noContent(res);
  });
}
