import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export interface IGoal {
  title: string;
  completed: boolean;
}

export interface IPerformanceReview extends Timestamps {
  employee: Types.ObjectId;
  cycle: string; // e.g. "2026 H2"
  rating: number; // 1-5
  goals: IGoal[];
  comments?: string;
}

const goalSchema = new Schema<IGoal>(
  { title: { type: String, required: true }, completed: { type: Boolean, default: false } },
  { _id: false },
);

const reviewSchema = new Schema<IPerformanceReview>(
  {
    employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    cycle: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    goals: { type: [goalSchema], default: [] },
    comments: { type: String, default: '' },
  },
  schemaOptions<IPerformanceReview>(),
);

reviewSchema.index({ employee: 1, cycle: 1 }, { unique: true });

export const PerformanceReviewModel = model<IPerformanceReview>('PerformanceReview', reviewSchema);
