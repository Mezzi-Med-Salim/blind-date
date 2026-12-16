import { AttendanceController } from '../controllers/AttendanceController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { AttendanceSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class AttendanceRouter extends BaseRouter {
  constructor(private readonly controller: AttendanceController, auth: AuthMiddleware) {
    super('/attendance', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate, RoleMiddleware.staff);
    this.router.get('/', V.validate({ query: AttendanceSchemas.daily }), c.daily);
    this.router.get('/summary', V.validate({ query: AttendanceSchemas.month }), c.summary);
    this.router.get('/employee/:id', V.validate({ params: idParams, query: AttendanceSchemas.month }), c.employeeHistory);
    this.router.put('/mark', V.validate({ body: AttendanceSchemas.mark }), c.mark);
    this.router.post('/bulk', V.validate({ body: AttendanceSchemas.bulk }), c.bulkMark);
  }
}
