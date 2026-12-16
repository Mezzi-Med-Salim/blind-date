import { Schema, model } from 'mongoose';
import { schemaOptions, Timestamps } from './common';
import { LEAVE_TYPES, LeaveType } from './Leave';

export interface ILeaveTypeConfig {
  type: LeaveType;
  days: number;
  color: string;
  description?: string;
}

export interface ICompanyInfo {
  name: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  currency: string;
  timezone: string;
}

export interface ISettings extends Timestamps {
  key: string;
  company: ICompanyInfo;
  leaveTypes: ILeaveTypeConfig[];
}

export const DEFAULT_LEAVE_TYPES: ILeaveTypeConfig[] = [
  { type: 'Annual', days: 21, color: '#2563EB', description: 'Paid vacation leave' },
  { type: 'Sick', days: 10, color: '#DC2626', description: 'Medical leave with or without certificate' },
  { type: 'Personal', days: 5, color: '#16A34A', description: 'Personal matters and family events' },
];

export const DEFAULT_COMPANY: ICompanyInfo = {
  name: 'Acme Corporation',
  email: 'hr@acme.com',
  phone: '+1 (555) 010-2000',
  address: '500 Market Street, San Francisco, CA',
  website: 'https://acme.example.com',
  currency: 'USD',
  timezone: 'UTC',
};

const settingsSchema = new Schema<ISettings>(
  {
    key: { type: String, default: 'global', unique: true },
    company: {
      name: String,
      email: String,
      phone: String,
      address: String,
      website: String,
      currency: String,
      timezone: String,
    },
    leaveTypes: [
      new Schema<ILeaveTypeConfig>(
        {
          type: { type: String, enum: LEAVE_TYPES, required: true },
          days: { type: Number, required: true, min: 0 },
          color: { type: String, default: '#2563EB' },
          description: { type: String, default: '' },
        },
        { _id: false },
      ),
    ],
  },
  schemaOptions<ISettings>(),
);

export const SettingsModel = model<ISettings>('Settings', settingsSchema);
