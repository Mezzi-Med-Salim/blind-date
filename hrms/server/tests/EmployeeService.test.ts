import { EmployeeService } from '../src/services/EmployeeService';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { DepartmentRepository } from '../src/repositories/DepartmentRepository';
import { ConflictError, NotFoundError, ValidationError } from '../src/utils/errors';
import { fakeDoc, mockNotifications, mockOf } from './helpers';

const input = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@acme.com',
  department: 'Technology',
  position: 'Software Engineer',
  joinDate: '2026-01-10',
  salary: 120000,
};

function setup() {
  const employees = mockOf<EmployeeRepository>({
    findByEmail: jest.fn().mockResolvedValue(null),
    create: jest.fn(async (data) => fakeDoc(data)),
    findById: jest.fn(),
    update: jest.fn(async (_id, update) => fakeDoc(update.$set)),
    delete: jest.fn(),
    findAll: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 10, totalPages: 1 }),
  });
  const departments = mockOf<DepartmentRepository>({ findByName: jest.fn().mockResolvedValue(fakeDoc({ name: 'Technology' })) });
  const notifications = mockNotifications();
  const cleanup = jest.fn().mockResolvedValue(undefined);
  const service = new EmployeeService(employees, departments, notifications, [cleanup]);
  return { employees, departments, notifications, cleanup, service };
}

describe('EmployeeService', () => {
  it('creates an employee and publishes an event', async () => {
    const { service, employees, notifications } = setup();
    const created = await service.create(input);
    expect(created.status).toBe('Active');
    expect(employees.create).toHaveBeenCalledWith(expect.objectContaining({ joinDate: new Date('2026-01-10') }));
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'employee.created', audience: ['Admin', 'HR'] }));
  });

  it('rejects duplicate emails and unknown departments', async () => {
    const { service, employees, departments } = setup();
    employees.findByEmail.mockResolvedValueOnce(fakeDoc({ email: input.email }));
    await expect(service.create(input)).rejects.toBeInstanceOf(ConflictError);
    departments.findByName.mockResolvedValueOnce(null);
    await expect(service.create(input)).rejects.toBeInstanceOf(ValidationError);
  });

  it('sets the exit date when an employee is terminated', async () => {
    const { service, employees } = setup();
    employees.findById.mockResolvedValue(fakeDoc({ ...input, status: 'Active' }));
    await service.update('id-1', { status: 'Terminated' });
    const update = employees.update.mock.calls[0][1].$set;
    expect(update.status).toBe('Terminated');
    expect(update.exitDate).toBeInstanceOf(Date);
  });

  it('deletes an employee and runs cascade cleanups', async () => {
    const { service, employees, cleanup } = setup();
    employees.delete.mockResolvedValueOnce(fakeDoc(input));
    await service.delete('id-1');
    expect(cleanup).toHaveBeenCalledWith('id-1');
    employees.delete.mockResolvedValueOnce(null);
    await expect(service.delete('missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('includes terminated employees only when asked', async () => {
    const { service, employees } = setup();
    await service.list({ status: 'all' });
    expect(employees.findAll.mock.calls[0][0].filter.status).toBeUndefined();
    await service.list({ status: 'Terminated' });
    expect(employees.findAll.mock.calls[1][0].filter.status).toBe('Terminated');
  });

  it('builds a token based search filter and whitelists sort fields', async () => {
    const { service, employees } = setup();
    await service.list({ search: 'ada love', department: 'Technology', sortBy: '$where', sortOrder: 'asc' });
    const options = employees.findAll.mock.calls[0][0];
    expect(options.filter.$and).toHaveLength(2);
    expect(options.filter.department).toBe('Technology');
    expect(options.filter.status).toEqual({ $ne: 'Terminated' });
    expect(options.sort).toEqual({ joinDate: 1, _id: 1 });
  });
});
