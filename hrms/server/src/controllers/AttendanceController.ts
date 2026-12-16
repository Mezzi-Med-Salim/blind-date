import { AttendanceService } from '../services/AttendanceService';
import { BaseController } from './BaseController';

export class AttendanceController extends BaseController {
  constructor(private readonly service: AttendanceService) {
    super();
  }

  daily = this.handle(async (req, res) => {
    const { date, search } = this.query<{ date?: string; search?: string }>(req);
    this.ok(res, await this.service.getDaily(date, search));
  });

  summary = this.handle(async (req, res) => {
    this.ok(res, await this.service.monthlySummary(this.query<{ month?: string }>(req).month));
  });

  employeeHistory = this.handle(async (req, res) => {
    this.ok(res, await this.service.employeeHistory(req.params.id, this.query<{ month?: string }>(req).month));
  });

  mark = this.handle(async (req, res) => {
    this.ok(res, await this.service.mark(req.body), 'Attendance saved');
  });

  bulkMark = this.handle(async (req, res) => {
    this.ok(res, await this.service.bulkMark(req.body.date, req.body.status, req.body.employeeIds), 'Attendance saved');
  });
}
