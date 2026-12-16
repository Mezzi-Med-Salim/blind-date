import { Schema, model } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const EMPLOYEE_STATUSES = ['Active', 'On Leave', 'Inactive', 'Terminated'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export interface IEmployee extends Timestamps {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joinDate: Date;
  salary: number;
  status: EmployeeStatus;
  avatar?: string;
  exitDate?: Date | null;
}

const employeeSchema = new Schema<IEmployee>(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    department: { type: String, required: true, index: true },
    position: { type: String, required: true },
    joinDate: { type: Date, required: true, index: true },
    salary: { type: Number, required: true, min: 0 },
    status: { type: String, enum: EMPLOYEE_STATUSES, default: 'Active', index: true },
    avatar: { type: String, default: '' },
    exitDate: { type: Date, default: null },
  },
  schemaOptions<IEmployee>(),
);

employeeSchema.virtual('fullName').get(function (this: IEmployee) {
  return `${this.firstName} ${this.lastName}`;
});

employeeSchema.index({ firstName: 'text', lastName: 'text', email: 'text', position: 'text' });

export const EmployeeModel = model<IEmployee>('Employee', employeeSchema);
