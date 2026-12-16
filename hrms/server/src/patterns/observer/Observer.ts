import { NotificationType, Role } from '../../models';

export type NotificationEventType =
  | 'leave.requested'
  | 'leave.approved'
  | 'leave.rejected'
  | 'employee.created'
  | 'payroll.processed'
  | 'candidate.hired';

export interface NotificationEvent {
  type: NotificationEventType;
  title: string;
  message: string;
  level: NotificationType;
  recipientUser?: string | null;
  recipientEmployee?: string | null;
  audience?: Role[];
  link?: string;
}

export interface Observer<E> {
  update(event: E): Promise<void>;
}

export interface Subject<E> {
  attach(observer: Observer<E>): void;
  detach(observer: Observer<E>): void;
  notify(event: E): Promise<void>;
}
