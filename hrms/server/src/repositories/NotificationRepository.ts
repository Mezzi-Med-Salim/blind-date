import { FilterQuery, HydratedDocument } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { INotification, NotificationModel, Role } from '../models';

export interface NotificationRecipient {
  userId: string;
  employeeId?: string | null;
  role: Role;
}

export class NotificationRepository extends BaseRepository<INotification> {
  constructor() {
    super(NotificationModel);
  }

  private recipientFilter(recipient: NotificationRecipient): FilterQuery<INotification> {
    const or: FilterQuery<INotification>[] = [{ recipientUser: recipient.userId }, { audience: recipient.role }];
    if (recipient.employeeId) or.push({ recipientEmployee: recipient.employeeId });
    return { $or: or };
  }

  async findFor(recipient: NotificationRecipient, limit = 20): Promise<HydratedDocument<INotification>[]> {
    return this.model.find(this.recipientFilter(recipient)).sort({ createdAt: -1 }).limit(limit).exec();
  }

  async countUnread(recipient: NotificationRecipient): Promise<number> {
    return this.model.countDocuments({ ...this.recipientFilter(recipient), read: false }).exec();
  }

  async markAllRead(recipient: NotificationRecipient): Promise<number> {
    return this.updateMany({ ...this.recipientFilter(recipient), read: false }, { $set: { read: true } });
  }
}
