import { EmployeeController } from '../controllers/EmployeeController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { EmployeeSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class EmployeeRouter extends BaseRouter {
  constructor(private readonly controller: EmployeeController, auth: AuthMiddleware) {
    super('/employees', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', RoleMiddleware.staff, V.validate({ query: EmployeeSchemas.list }), c.list);
    this.router.get('/search', RoleMiddleware.staff, V.validate({ query: EmployeeSchemas.search }), c.search);
    this.router.get('/:id', RoleMiddleware.staff, V.validate({ params: idParams }), c.getById);
    this.router.post('/', RoleMiddleware.staff, V.validate({ body: EmployeeSchemas.create }), c.create);
    this.router.put('/:id', RoleMiddleware.staff, V.validate({ params: idParams, body: EmployeeSchemas.update }), c.update);
    this.router.delete('/:id', RoleMiddleware.staff, V.validate({ params: idParams }), c.remove);
  }
}
