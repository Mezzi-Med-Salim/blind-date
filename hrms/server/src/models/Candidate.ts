import { Schema, model, Types } from 'mongoose';
import { schemaOptions, Timestamps } from './common';

export const CANDIDATE_STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired'] as const;
export type CandidateStage = (typeof CANDIDATE_STAGES)[number];

export interface ICandidate extends Timestamps {
  name: string;
  email?: string;
  phone?: string;
  position: Types.ObjectId;
  stage: CandidateStage;
  rating?: number;
  notes?: string;
}

const candidateSchema = new Schema<ICandidate>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '' },
    position: { type: Schema.Types.ObjectId, ref: 'JobPosition', required: true, index: true },
    stage: { type: String, enum: CANDIDATE_STAGES, default: 'Applied', index: true },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    notes: { type: String, default: '' },
  },
  schemaOptions<ICandidate>(),
);

export const CandidateModel = model<ICandidate>('Candidate', candidateSchema);
