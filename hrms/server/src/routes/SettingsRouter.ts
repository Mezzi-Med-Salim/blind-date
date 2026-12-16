import { SettingsController } from '../controllers/SettingsController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { SettingsSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class SettingsRouter extends BaseRouter {
  constructor(private readonly controller: SettingsController, auth: AuthMiddleware) {
    super('/settings', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', c.get);
    this.router.put('/company', RoleMiddleware.staff, V.validate({ body: SettingsSchemas.company }), c.updateCompany);
    this.router.put('/leave-types', RoleMiddleware.staff, V.validate({ body: SettingsSchemas.leaveTypes }), c.updateLeaveTypes);
  }
}
