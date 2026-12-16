import { PayrollListQuery, PayrollService } from '../services/PayrollService';
import { BaseController } from './BaseController';

export class PayrollController extends BaseController {
  constructor(private readonly service: PayrollService) {
    super();
  }

  list = this.handle(async (req, res) => {
    this.paginated(res, await this.service.list(this.query<PayrollListQuery>(req), this.currentUser(req)));
  });

  months = this.handle(async (_req, res) => {
    this.ok(res, await this.service.months());
  });

  getById = this.handle(async (req, res) => {
    this.ok(res, await this.service.getById(req.params.id, this.currentUser(req)));
  });

  run = this.handle(async (req, res) => {
    const result = await this.service.run(req.body.month);
    this.created(res, result, `Payroll generated for ${result.month}`);
  });

  markPaid = this.handle(async (req, res) => {
    this.ok(res, await this.service.markPaid(req.params.id), 'Payslip marked as paid');
  });

  markMonthPaid = this.handle(async (req, res) => {
    this.ok(res, await this.service.markMonthPaid(req.body.month), 'Payroll marked as paid');
  });

  remove = this.handle(async (req, res) => {
    await this.service.delete(req.params.id);
    this.noContent(res);
  });
}
