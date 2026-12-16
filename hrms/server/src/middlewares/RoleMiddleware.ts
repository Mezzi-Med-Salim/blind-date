import { NextFunction, Request, RequestHandler, Response } from 'express';
import { Role } from '../models';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export class RoleMiddleware {
  static allow(...roles: Role[]): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction) => {
      if (!req.user) return next(new UnauthorizedError());
      if (!roles.includes(req.user.role)) return next(new ForbiddenError());
      next();
    };
  }

  static readonly staff = RoleMiddleware.allow('Admin', 'HR');
  static readonly adminOnly = RoleMiddleware.allow('Admin');
}
