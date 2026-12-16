import { DashboardController } from '../controllers/DashboardController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { DashboardSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class DashboardRouter extends BaseRouter {
  constructor(private readonly controller: DashboardController, auth: AuthMiddleware) {
    super('/dashboard', auth);
  }

  protected registerRoutes(): void {
    this.router.use(this.auth.authenticate, RoleMiddleware.staff);
    this.router.get('/stats', V.validate({ query: DashboardSchemas.stats }), this.controller.stats);
  }
}

export class ReportRouter extends BaseRouter {
  constructor(private readonly controller: DashboardController, auth: AuthMiddleware) {
    super('/reports', auth);
  }

  protected registerRoutes(): void {
    this.router.use(this.auth.authenticate, RoleMiddleware.staff);
    this.router.get('/overview', V.validate({ query: DashboardSchemas.reports }), this.controller.reportOverview);
  }
}
