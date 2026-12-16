import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodTypeAny } from 'zod';

export interface RequestSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/** Validates (and coerces) request parts with Zod. Errors are forwarded to the ErrorHandler. */
export class ValidationMiddleware {
  static validate(schemas: RequestSchemas): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction) => {
      try {
        if (schemas.params) req.params = schemas.params.parse(req.params);
        if (schemas.query) req.query = schemas.query.parse(req.query);
        if (schemas.body) req.body = schemas.body.parse(req.body);
        next();
      } catch (error) {
        next(error);
      }
    };
  }
}
