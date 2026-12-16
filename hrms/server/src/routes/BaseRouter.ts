import { Router } from 'express';
import { AuthMiddleware } from '../middlewares/AuthMiddleware';

/** A module router: subclasses register their controller actions in `registerRoutes`. */
export abstract class BaseRouter {
  readonly router: Router = Router();
  private built = false;

  constructor(
    readonly path: string,
    protected readonly auth: AuthMiddleware,
  ) {}

  protected abstract registerRoutes(): void;

  build(): Router {
    if (!this.built) {
      this.registerRoutes();
      this.built = true;
    }
    return this.router;
  }
}
