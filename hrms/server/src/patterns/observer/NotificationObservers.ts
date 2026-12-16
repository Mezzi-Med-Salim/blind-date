import { NotificationRepository } from '../../repositories/NotificationRepository';
import { Logger } from '../../utils/Logger';
import { NotificationEvent, Observer } from './Observer';

/** Persists the event as an in-app notification shown in the bell menu. */
export class InAppNotificationObserver implements Observer<NotificationEvent> {
  constructor(private readonly repository: NotificationRepository) {}

  async update(event: NotificationEvent): Promise<void> {
    await this.repository.create({
      title: event.title,
      message: event.message,
      type: event.level,
      recipientUser: event.recipientUser ? (event.recipientUser as never) : null,
      recipientEmployee: event.recipientEmployee ? (event.recipientEmployee as never) : null,
      audience: event.audience ?? [],
      link: event.link ?? '',
      read: false,
    });
  }
}

/** Simulates an e-mail channel. Swap for a real mail transport in production. */
export class EmailNotificationObserver implements Observer<NotificationEvent> {
  private readonly logger = new Logger('Email');

  async update(event: NotificationEvent): Promise<void> {
    const to = event.recipientEmployee
      ? `employee:${event.recipientEmployee}`
      : (event.audience ?? []).join(',') || 'nobody';
    this.logger.info(`(simulated) to=${to} subject="${event.title}"`);
  }
}
