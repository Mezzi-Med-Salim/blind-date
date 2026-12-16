import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export interface IDepartment extends Timestamps {
  name: string;
  manager?: Types.ObjectId | null;
  description?: string;
}

const departmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    manager: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    description: { type: String, default: '' },
  },
  schemaOptions<IDepartment>(),
);

export const DepartmentModel = model<IDepartment>('Department', departmentSchema);
