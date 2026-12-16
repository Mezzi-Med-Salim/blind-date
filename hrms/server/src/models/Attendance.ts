import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export interface IAttendance extends Timestamps {
  employee: Types.ObjectId;
  date: Date;
  status: AttendanceStatus;
  checkIn?: string;
  checkOut?: string;
}

const attendanceSchema = new Schema<IAttendance>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    date: { type: Date, required: true, index: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true },
    checkIn: { type: String, default: '' },
    checkOut: { type: String, default: '' },
  },
  schemaOptions<IAttendance>(),
);

attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export const AttendanceModel = model<IAttendance>('Attendance', attendanceSchema);
