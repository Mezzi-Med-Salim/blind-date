import { Schema, model } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const POSITION_STATUSES = ['Open', 'On Hold', 'Closed'] as const;
export type PositionStatus = (typeof POSITION_STATUSES)[number];

export interface IJobPosition extends Timestamps {
  title: string;
  department: string;
  status: PositionStatus;
  location?: string;
  employmentType?: string;
  description?: string;
  openedAt: Date;
  closedAt?: Date | null;
}

const jobPositionSchema = new Schema<IJobPosition>(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, required: true },
    status: { type: String, enum: POSITION_STATUSES, default: 'Open', index: true },
    location: { type: String, default: 'Remote' },
    employmentType: { type: String, default: 'Full-time' },
    description: { type: String, default: '' },
    openedAt: { type: Date, default: () => new Date() },
    closedAt: { type: Date, default: null },
  },
  schemaOptions<IJobPosition>(),
);

export const JobPositionModel = model<IJobPosition>('JobPosition', jobPositionSchema);
