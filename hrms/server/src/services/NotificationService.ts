import { HydratedDocument } from 'mongoose';
import { INotification } from '../models';
import { NotificationEvent, Observer, Subject } from '../patterns/observer';
import { NotificationRecipient, NotificationRepository } from '../repositories/NotificationRepository';
import { NotFoundError } from '../utils/errors';
import { Logger } from '../utils/Logger';

/**
 * Subject of the Observer pattern. Domain services publish events here;
 * every attached observer (in-app, e-mail, ...) reacts independently.
 */
export class NotificationService implements Subject<NotificationEvent> {
  private readonly observers = new Set<Observer<NotificationEvent>>();
  private readonly logger = new Logger('NotificationService');

  constructor(private readonly repository: NotificationRepository) {}

  attach(observer: Observer<NotificationEvent>): void {
    this.observers.add(observer);
  }

  detach(observer: Observer<NotificationEvent>): void {
    this.observers.delete(observer);
  }

  async notify(event: NotificationEvent): Promise<void> {
    const results = await Promise.allSettled(Array.from(this.observers).map((o) => o.update(event)));
    results.forEach((r) => {
      if (r.status === 'rejected') this.logger.error(`Observer failed for ${event.type}`, r.reason);
    });
  }

  async listFor(recipient: NotificationRecipient): Promise<{ items: HydratedDocument<INotification>[]; unread: number }> {
    const [items, unread] = await Promise.all([
      this.repository.findFor(recipient),
      this.repository.countUnread(recipient),
    ]);
    return { items, unread };
  }

  async markRead(id: string): Promise<HydratedDocument<INotification>> {
    const updated = await this.repository.update(id, { $set: { read: true } });
    if (!updated) throw new NotFoundError('Notification');
    return updated;
  }

  async markAllRead(recipient: NotificationRecipient): Promise<number> {
    return this.repository.markAllRead(recipient);
  }
}
