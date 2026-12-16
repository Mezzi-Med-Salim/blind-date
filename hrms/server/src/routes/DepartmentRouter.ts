import { DepartmentController } from '../controllers/DepartmentController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { DepartmentSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class DepartmentRouter extends BaseRouter {
  constructor(private readonly controller: DepartmentController, auth: AuthMiddleware) {
    super('/departments', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', c.list);
    this.router.get('/:id', V.validate({ params: idParams }), c.getById);
    this.router.post('/', RoleMiddleware.staff, V.validate({ body: DepartmentSchemas.create }), c.create);
    this.router.put('/:id', RoleMiddleware.staff, V.validate({ params: idParams, body: DepartmentSchemas.update }), c.update);
    this.router.delete('/:id', RoleMiddleware.staff, V.validate({ params: idParams }), c.remove);
  }
}
