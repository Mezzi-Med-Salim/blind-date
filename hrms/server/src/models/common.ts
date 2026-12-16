import { SchemaOptions } from 'mongoose';

/**
 * Shared schema options: timestamps + JSON output with `id` instead of `_id`.
 * `hidden` lists fields that must never be serialised (e.g. password).
 */
export function schemaOptions<T>(hidden: string[] = []): SchemaOptions<T> {
  return {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: unknown, ret: Record<string, unknown>) => {
        delete ret._id;
        hidden.forEach((field) => delete ret[field]);
        return ret;
      },
    },
    toObject: { virtuals: true },
  } as SchemaOptions<T>;
}

export interface Timestamps {
  createdAt?: Date;
  updatedAt?: Date;
}
