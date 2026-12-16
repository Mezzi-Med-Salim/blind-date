import { NextFunction, Request, RequestHandler, Response } from 'express';
import '../types/auth';
import { PaginatedResult } from '../repositories/BaseRepository';
import { AuthUser } from '../types/auth';
import { UnauthorizedError } from '../utils/errors';

type Action = (req: Request, res: Response) => Promise<void>;

/**
 * Common response helpers and error forwarding for every controller.
 * Each action is wrapped by `handle`, so thrown errors reach the ErrorHandler.
 */
export abstract class BaseController {
  protected handle(action: Action): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      action.call(this, req, res).catch(next);
    };
  }

  protected ok<T>(res: Response, data: T, message?: string): void {
    res.status(200).json({ success: true, message, data });
  }

  protected created<T>(res: Response, data: T, message = 'Created successfully'): void {
    res.status(201).json({ success: true, message, data });
  }

  protected paginated<T>(res: Response, result: PaginatedResult<T>): void {
    res.status(200).json({
      success: true,
      data: result.data,
      meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
    });
  }

  protected noContent(res: Response): void {
    res.status(204).send();
  }

  protected currentUser(req: Request): AuthUser {
    if (!req.user) throw new UnauthorizedError();
    return req.user;
  }

  protected query<T>(req: Request): T {
    return req.query as unknown as T;
  }
}
