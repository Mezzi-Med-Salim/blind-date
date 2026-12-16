import { HydratedDocument } from 'mongoose';
import { IUser, Role } from '../models';
import { UserRepository } from '../repositories/UserRepository';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/errors';
import { PasswordHasher, TokenPayload, TokenProvider } from '../utils/security';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  employeeId?: string | null;
}

export interface AuthResult {
  token: string;
  user: HydratedDocument<IUser>;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly employees: EmployeeRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenProvider,
  ) {}

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.users.findByEmail(email, true);
    if (!user || !(await this.hasher.compare(password, user.password))) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return { token: this.issueToken(user), user };
  }

  async register(input: RegisterInput): Promise<HydratedDocument<IUser>> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError('A user with this email already exists');
    }
    if (input.employeeId && !(await this.employees.findById(input.employeeId))) {
      throw new ValidationError('Linked employee does not exist');
    }
    const password = await this.hasher.hash(input.password);
    return this.users.create({
      name: input.name,
      email: input.email,
      password,
      role: input.role,
      employeeRef: (input.employeeId ?? null) as never,
    });
  }

  async me(userId: string): Promise<HydratedDocument<IUser>> {
    const user = await this.users.findById(userId, 'employeeRef');
    if (!user) throw new NotFoundError('User');
    return user;
  }

  async updateProfile(userId: string, data: { name?: string; email?: string }): Promise<HydratedDocument<IUser>> {
    if (data.email) {
      const existing = await this.users.findByEmail(data.email);
      if (existing && existing.id !== userId) throw new ConflictError('Email already in use');
    }
    const user = await this.users.update(userId, { $set: data }, 'employeeRef');
    if (!user) throw new NotFoundError('User');
    return user;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user) throw new NotFoundError('User');
    if (!(await this.hasher.compare(currentPassword, user.password))) {
      throw new ValidationError('Current password is incorrect');
    }
    const password = await this.hasher.hash(newPassword);
    await this.users.update(userId, { $set: { password } });
  }

  verifyToken(token: string): TokenPayload {
    return this.tokens.verify(token);
  }

  private issueToken(user: HydratedDocument<IUser>): string {
    return this.tokens.sign({
      sub: user.id,
      role: user.role,
      email: user.email,
      employeeId: user.employeeRef ? user.employeeRef.toString() : null,
    });
  }
}
