import { LeaveController } from '../controllers/LeaveController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { LeaveSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class LeaveRouter extends BaseRouter {
  constructor(private readonly controller: LeaveController, auth: AuthMiddleware) {
    super('/leaves', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', V.validate({ query: LeaveSchemas.list }), c.list);
    this.router.get('/balances', RoleMiddleware.staff, V.validate({ query: LeaveSchemas.balances }), c.balances);
    this.router.get('/balance/me', c.myBalance);
    this.router.get('/balance/:id', V.validate({ params: idParams }), c.balanceFor);
    this.router.post('/', V.validate({ body: LeaveSchemas.create }), c.create);
    this.router.patch('/:id/approve', RoleMiddleware.staff, V.validate({ params: idParams }), c.approve);
    this.router.patch('/:id/reject', RoleMiddleware.staff, V.validate({ params: idParams }), c.reject);
    this.router.delete('/:id', V.validate({ params: idParams }), c.remove);
  }
}
