import { NextFunction, Request, RequestHandler, Response } from 'express';
import '../types/auth';
import { AuthService } from '../services/AuthService';
import { UnauthorizedError } from '../utils/errors';

export class AuthMiddleware {
  constructor(private readonly auth: AuthService) {}

  authenticate: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
    try {
      const header = req.headers.authorization ?? '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) throw new UnauthorizedError();
      const payload = this.auth.verifyToken(token);
      req.user = { id: payload.sub, role: payload.role, email: payload.email, employeeId: payload.employeeId ?? null };
      next();
    } catch (error) {
      next(error);
    }
  };
}
