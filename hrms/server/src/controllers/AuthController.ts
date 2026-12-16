import { AuthService } from '../services/AuthService';
import { BaseController } from './BaseController';

export class AuthController extends BaseController {
  constructor(private readonly service: AuthService) {
    super();
  }

  login = this.handle(async (req, res) => {
    const result = await this.service.login(req.body.email, req.body.password);
    this.ok(res, result, 'Logged in');
  });

  register = this.handle(async (req, res) => {
    this.created(res, await this.service.register(req.body), 'User created');
  });

  me = this.handle(async (req, res) => {
    this.ok(res, await this.service.me(this.currentUser(req).id));
  });

  updateProfile = this.handle(async (req, res) => {
    this.ok(res, await this.service.updateProfile(this.currentUser(req).id, req.body), 'Profile updated');
  });

  changePassword = this.handle(async (req, res) => {
    await this.service.changePassword(this.currentUser(req).id, req.body.currentPassword, req.body.newPassword);
    this.ok(res, null, 'Password changed');
  });
}
