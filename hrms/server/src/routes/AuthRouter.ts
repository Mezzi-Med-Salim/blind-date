import { AuthController } from '../controllers/AuthController';
import { AuthMiddleware, RoleMiddleware, ValidationMiddleware as V } from '../middlewares';
import { AuthSchemas } from '../validators/schemas';
import { BaseRouter } from './BaseRouter';

export class AuthRouter extends BaseRouter {
  constructor(private readonly controller: AuthController, auth: AuthMiddleware) {
    super('/auth', auth);
  }

  protected registerRoutes(): void {
    const c = this.controller;
    this.router.post('/login', V.validate({ body: AuthSchemas.login }), c.login);
    this.router.post('/register', this.auth.authenticate, RoleMiddleware.adminOnly, V.validate({ body: AuthSchemas.register }), c.register);
    this.router.get('/me', this.auth.authenticate, c.me);
    this.router.put('/me', this.auth.authenticate, V.validate({ body: AuthSchemas.profile }), c.updateProfile);
    this.router.put('/me/password', this.auth.authenticate, V.validate({ body: AuthSchemas.password }), c.changePassword);
  }
}
