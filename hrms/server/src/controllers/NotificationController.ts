import { NotificationService } from '../services/NotificationService';
import { BaseController } from './BaseController';

export class NotificationController extends BaseController {
  constructor(private readonly service: NotificationService) {
    super();
  }

  private recipient(user: { id: string; employeeId?: string | null; role: 'Admin' | 'HR' | 'Employee' }) {
    return { userId: user.id, employeeId: user.employeeId, role: user.role };
  }

  list = this.handle(async (req, res) => {
    this.ok(res, await this.service.listFor(this.recipient(this.currentUser(req))));
  });

  markRead = this.handle(async (req, res) => {
    this.ok(res, await this.service.markRead(req.params.id));
  });

  markAllRead = this.handle(async (req, res) => {
    this.ok(res, { updated: await this.service.markAllRead(this.recipient(this.currentUser(req))) });
  });
}
