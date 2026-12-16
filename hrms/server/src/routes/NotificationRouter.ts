import { NotificationController } from '../controllers/NotificationController';
import { AuthMiddleware, ValidationMiddleware as V } from '../middlewares';
import { idParams } from '../validators/common';
import { BaseRouter } from './BaseRouter';

export class NotificationRouter extends BaseRouter {
  constructor(private readonly controller: NotificationController, auth: AuthMiddleware) {
    super('/notifications', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.use(this.auth.authenticate);
    this.router.get('/', c.list);
    this.router.patch('/read-all', c.markAllRead);
    this.router.patch('/:id/read', V.validate({ params: idParams }), c.markRead);
  }
}
