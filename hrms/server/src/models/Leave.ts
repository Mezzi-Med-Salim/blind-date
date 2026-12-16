import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const LEAVE_TYPES = ['Annual', 'Sick', 'Personal'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];
export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export interface ILeave extends Timestamps {
  employee: Types.ObjectId;
  type: LeaveType;
  startDate: Date;
  endDate: Date;
  days: number;
  status: LeaveStatus;
  reason?: string;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
}

const leaveSchema = new Schema<ILeave>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    type: { type: String, enum: LEAVE_TYPES, required: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true, index: true },
    days: { type: Number, required: true, min: 0 },
    status: { type: String, enum: LEAVE_STATUSES, default: 'Pending', index: true },
    reason: { type: String, default: '' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  schemaOptions<ILeave>(),
);

export const LeaveModel = model<ILeave>('Leave', leaveSchema);
