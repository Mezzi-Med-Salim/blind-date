import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';
import { ROLES, Role } from './User';

export const NOTIFICATION_TYPES = ['info', 'success', 'warning'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotification extends Timestamps {
  title: string;
  message: string;
  type: NotificationType;
  recipientUser?: Types.ObjectId | null;
  recipientEmployee?: Types.ObjectId | null;
  audience: Role[];
  link?: string;
  read: boolean;
}

const notificationSchema = new Schema<INotification>(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: 'info' },
    recipientUser: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    recipientEmployee: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    audience: { type: [String], enum: ROLES, default: [] },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  schemaOptions<INotification>(),
);

export const NotificationModel = model<INotification>('Notification', notificationSchema);
