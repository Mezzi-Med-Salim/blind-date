import { NotificationService } from '../src/services/NotificationService';
import { NotificationRepository } from '../src/repositories/NotificationRepository';
import { InAppNotificationObserver, NotificationEvent, Observer } from '../src/patterns/observer';
import { mockOf } from './helpers';

const event: NotificationEvent = {
  type: 'leave.approved',
  title: 'Leave request approved',
  message: 'Your leave was approved.',
  level: 'success',
  recipientEmployee: '64b7f0f0f0f0f0f0f0f0f0f0',
};

describe('NotificationService (Observer pattern)', () => {
  it('notifies every attached observer', async () => {
    const service = new NotificationService(mockOf<NotificationRepository>({}));
    const a: Observer<NotificationEvent> = { update: jest.fn().mockResolvedValue(undefined) };
    const b: Observer<NotificationEvent> = { update: jest.fn().mockResolvedValue(undefined) };
    service.attach(a);
    service.attach(b);
    await service.notify(event);
    expect(a.update).toHaveBeenCalledWith(event);
    expect(b.update).toHaveBeenCalledWith(event);
  });

  it('stops notifying detached observers', async () => {
    const service = new NotificationService(mockOf<NotificationRepository>({}));
    const a: Observer<NotificationEvent> = { update: jest.fn().mockResolvedValue(undefined) };
    service.attach(a);
    service.detach(a);
    await service.notify(event);
    expect(a.update).not.toHaveBeenCalled();
  });

  it('isolates failing observers', async () => {
    const service = new NotificationService(mockOf<NotificationRepository>({}));
    const failing: Observer<NotificationEvent> = { update: jest.fn().mockRejectedValue(new Error('smtp down')) };
    const ok: Observer<NotificationEvent> = { update: jest.fn().mockResolvedValue(undefined) };
    service.attach(failing);
    service.attach(ok);
    await expect(service.notify(event)).resolves.toBeUndefined();
    expect(ok.update).toHaveBeenCalled();
  });

  it('persists in-app notifications for the employee', async () => {
    const repo = mockOf<NotificationRepository>({ create: jest.fn().mockResolvedValue({}) });
    await new InAppNotificationObserver(repo).update(event);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: event.title, recipientEmployee: event.recipientEmployee, read: false, type: 'success' }),
    );
  });
});
