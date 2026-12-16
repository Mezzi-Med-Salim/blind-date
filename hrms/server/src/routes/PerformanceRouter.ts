import { PerformanceController } from '../controllers/PerformanceController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { PerformanceSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class PerformanceRouter extends BaseRouter {
  constructor(private readonly controller: PerformanceController, auth: AuthMiddleware) {
    super('/performance', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', V.validate({ query: PerformanceSchemas.list }), c.list);
    this.router.get('/cycles', RoleMiddleware.staff, c.cycles);
    this.router.get('/:id', RoleMiddleware.staff, V.validate({ params: idParams }), c.getById);
    this.router.post('/', RoleMiddleware.staff, V.validate({ body: PerformanceSchemas.create }), c.create);
    this.router.put('/:id', RoleMiddleware.staff, V.validate({ params: idParams, body: PerformanceSchemas.update }), c.update);
    this.router.delete('/:id', RoleMiddleware.staff, V.validate({ params: idParams }), c.remove);
  }
}
