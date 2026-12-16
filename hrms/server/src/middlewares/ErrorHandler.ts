import { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError, NotFoundError } from '../utils/errors';
import { Logger } from '../utils/Logger';

interface ErrorBody {
  success: false;
  message: string;
  details?: unknown;
}

export class ErrorHandler {
  private readonly logger = new Logger('ErrorHandler');

  notFound: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl}`));
  };

  handle: ErrorRequestHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const { status, body } = this.normalize(err);
    if (status >= 500) this.logger.error('Unhandled error', err);
    res.status(status).json(body);
  };

  private normalize(err: unknown): { status: number; body: ErrorBody } {
    if (err instanceof AppError) {
      return { status: err.statusCode, body: { success: false, message: err.message, details: err.details } };
    }
    if (err instanceof ZodError) {
      const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      const message = details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message)).join(', ');
      return { status: 400, body: { success: false, message: message || 'Validation failed', details } };
    }
    if (err instanceof mongoose.Error.CastError) {
      return { status: 400, body: { success: false, message: `Invalid value for ${err.path}` } };
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
      return { status: 400, body: { success: false, message: 'Validation failed', details } };
    }
    if (typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000) {
      const keys = Object.keys((err as { keyValue?: Record<string, unknown> }).keyValue ?? {});
      return { status: 409, body: { success: false, message: `Duplicate value for ${keys.join(', ') || 'unique field'}` } };
    }
    if (err instanceof SyntaxError && 'body' in (err as object)) {
      return { status: 400, body: { success: false, message: 'Malformed JSON body' } };
    }
    return { status: 500, body: { success: false, message: 'Internal server error' } };
  }
}
