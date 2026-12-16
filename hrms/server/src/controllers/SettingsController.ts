import { SettingsService } from '../services/SettingsService';
import { BaseController } from './BaseController';

export class SettingsController extends BaseController {
  constructor(private readonly service: SettingsService) {
    super();
  }

  get = this.handle(async (_req, res) => {
    this.ok(res, await this.service.get());
  });

  updateCompany = this.handle(async (req, res) => {
    this.ok(res, await this.service.updateCompany(req.body), 'Company info saved');
  });

  updateLeaveTypes = this.handle(async (req, res) => {
    this.ok(res, await this.service.updateLeaveTypes(req.body.leaveTypes), 'Leave types saved');
  });
}
