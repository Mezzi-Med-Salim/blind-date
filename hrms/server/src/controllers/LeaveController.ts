import { LeaveListQuery, LeaveService } from '../services/LeaveService';
import { ForbiddenError } from '../utils/errors';
import { BaseController } from './BaseController';

export class LeaveController extends BaseController {
  constructor(private readonly service: LeaveService) {
    super();
  }

  list = this.handle(async (req, res) => {
    this.paginated(res, await this.service.list(this.query<LeaveListQuery>(req), this.currentUser(req)));
  });

  create = this.handle(async (req, res) => {
    this.created(res, await this.service.create(req.body, this.currentUser(req)), 'Leave request submitted');
  });

  approve = this.handle(async (req, res) => {
    this.ok(res, await this.service.approve(req.params.id, this.currentUser(req)), 'Leave approved');
  });

  reject = this.handle(async (req, res) => {
    this.ok(res, await this.service.reject(req.params.id, this.currentUser(req)), 'Leave rejected');
  });

  remove = this.handle(async (req, res) => {
    await this.service.delete(req.params.id, this.currentUser(req));
    this.noContent(res);
  });

  balances = this.handle(async (req, res) => {
    this.ok(res, await this.service.balances(this.query<{ search?: string }>(req).search));
  });

  balanceFor = this.handle(async (req, res) => {
    const user = this.currentUser(req);
    if (user.role === 'Employee' && user.employeeId !== req.params.id) throw new ForbiddenError();
    this.ok(res, await this.service.balanceFor(req.params.id));
  });

  myBalance = this.handle(async (req, res) => {
    const user = this.currentUser(req);
    if (!user.employeeId) {
      this.ok(res, null);
      return;
    }
    this.ok(res, await this.service.balanceFor(user.employeeId));
  });
}
