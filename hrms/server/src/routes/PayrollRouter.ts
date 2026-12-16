import { PayrollController } from '../controllers/PayrollController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { PayrollSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class PayrollRouter extends BaseRouter {
  constructor(private readonly controller: PayrollController, auth: AuthMiddleware) {
    super('/payroll', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', V.validate({ query: PayrollSchemas.list }), c.list);
    this.router.get('/months', RoleMiddleware.staff, c.months);
    this.router.get('/:id', V.validate({ params: idParams }), c.getById);
    this.router.post('/run', RoleMiddleware.staff, V.validate({ body: PayrollSchemas.run }), c.run);
    this.router.patch('/pay-month', RoleMiddleware.staff, V.validate({ body: PayrollSchemas.run }), c.markMonthPaid);
    this.router.patch('/:id/pay', RoleMiddleware.staff, V.validate({ params: idParams }), c.markPaid);
    this.router.delete('/:id', RoleMiddleware.staff, V.validate({ params: idParams }), c.remove);
  }
}
