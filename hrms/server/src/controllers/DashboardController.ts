import { DashboardService } from '../services/DashboardService';
import { ReportService } from '../services/ReportService';
import { Period } from '../utils/dates';
import { BaseController } from './BaseController';

export class DashboardController extends BaseController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly reports: ReportService,
  ) {
    super();
  }

  stats = this.handle(async (req, res) => {
    this.ok(res, await this.dashboard.getStats(this.query<{ period?: Period }>(req).period ?? 'month'));
  });

  reportOverview = this.handle(async (req, res) => {
    this.ok(res, await this.reports.overview(this.query<{ months?: number }>(req).months ?? 12));
  });
}
