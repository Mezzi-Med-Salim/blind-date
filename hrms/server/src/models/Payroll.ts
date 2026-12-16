import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const PAYROLL_STATUSES = ['Draft', 'Processed', 'Paid'] as const;
export type PayrollStatus = (typeof PAYROLL_STATUSES)[number];

export interface IPayLine {
  name: string;
  amount: number;
}

export interface IPayroll extends Timestamps {
  employee: Types.ObjectId;
  month: string; // "YYYY-MM"
  base: number;
  allowances: number;
  deductions: number;
  net: number;
  status: PayrollStatus;
  breakdown: { allowances: IPayLine[]; deductions: IPayLine[] };
  paidAt?: Date | null;
}

const payLineSchema = new Schema<IPayLine>({ name: String, amount: Number }, { _id: false });

const payrollSchema = new Schema<IPayroll>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/, index: true },
    base: { type: Number, required: true },
    allowances: { type: Number, required: true },
    deductions: { type: Number, required: true },
    net: { type: Number, required: true },
    status: { type: String, enum: PAYROLL_STATUSES, default: 'Processed' },
    breakdown: {
      allowances: { type: [payLineSchema], default: [] },
      deductions: { type: [payLineSchema], default: [] },
    },
    paidAt: { type: Date, default: null },
  },
  schemaOptions<IPayroll>(),
);

payrollSchema.index({ employee: 1, month: 1 }, { unique: true });

export const PayrollModel = model<IPayroll>('Payroll', payrollSchema);
