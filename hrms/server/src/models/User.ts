import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const ROLES = ['Admin', 'HR', 'Employee'] as const;
export type Role = (typeof ROLES)[number];

export interface IUser extends Timestamps {
  name: string;
  email: string;
  password: string;
  role: Role;
  employeeRef?: Types.ObjectId | null;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'Employee' },
    employeeRef: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  },
  schemaOptions<IUser>(['password']),
);

export const UserModel = model<IUser>('User', userSchema);
