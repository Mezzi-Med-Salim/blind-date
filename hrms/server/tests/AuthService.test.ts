import { AuthService } from '../src/services/AuthService';
import { UserRepository } from '../src/repositories/UserRepository';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { PasswordHasher, TokenProvider } from '../src/utils/security';
import { ConflictError, UnauthorizedError, ValidationError } from '../src/utils/errors';
import { fakeDoc, mockOf } from './helpers';

function setup() {
  const users = mockOf<UserRepository>({
    findByEmail: jest.fn(),
    findByIdWithPassword: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    findById: jest.fn(),
  });
  const employees = mockOf<EmployeeRepository>({ findById: jest.fn() });
  const hasher: PasswordHasher = {
    hash: jest.fn(async (p: string) => `hashed:${p}`),
    compare: jest.fn(async (p: string, h: string) => h === `hashed:${p}`),
  };
  const tokens: TokenProvider = { sign: jest.fn().mockReturnValue('jwt-token'), verify: jest.fn() };
  return { users, employees, hasher, tokens, service: new AuthService(users, employees, hasher, tokens) };
}

describe('AuthService', () => {
  it('logs in with valid credentials and signs a token', async () => {
    const { users, tokens, service } = setup();
    const user = fakeDoc({ email: 'admin@hrms.com', password: 'hashed:Admin123!', role: 'Admin', employeeRef: null });
    users.findByEmail.mockResolvedValue(user);
    const result = await service.login('admin@hrms.com', 'Admin123!');
    expect(result.token).toBe('jwt-token');
    expect(tokens.sign).toHaveBeenCalledWith({ sub: user.id, role: 'Admin', email: 'admin@hrms.com', employeeId: null });
  });

  it('rejects a wrong password or unknown user', async () => {
    const { users, service } = setup();
    users.findByEmail.mockResolvedValueOnce(fakeDoc({ email: 'a@b.c', password: 'hashed:right', role: 'HR' }));
    await expect(service.login('a@b.c', 'wrong')).rejects.toBeInstanceOf(UnauthorizedError);
    users.findByEmail.mockResolvedValueOnce(null);
    await expect(service.login('x@y.z', 'any')).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('hashes passwords on register and rejects duplicates', async () => {
    const { users, service } = setup();
    users.findByEmail.mockResolvedValueOnce(null);
    users.create.mockImplementation(async (data) => fakeDoc(data));
    await service.register({ name: 'New HR', email: 'new@hrms.com', password: 'Password1!', role: 'HR' });
    expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ password: 'hashed:Password1!' }));

    users.findByEmail.mockResolvedValueOnce(fakeDoc({ email: 'new@hrms.com' }));
    await expect(
      service.register({ name: 'Dup', email: 'new@hrms.com', password: 'Password1!', role: 'HR' }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('requires the current password to change it', async () => {
    const { users, service } = setup();
    users.findByIdWithPassword.mockResolvedValue(fakeDoc({ password: 'hashed:old-pass' }));
    await expect(service.changePassword('u1', 'nope', 'NewPassword1')).rejects.toBeInstanceOf(ValidationError);
    await service.changePassword('u1', 'old-pass', 'NewPassword1');
    expect(users.update).toHaveBeenCalledWith('u1', { $set: { password: 'hashed:NewPassword1' } });
  });
});
