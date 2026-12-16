import { DepartmentService } from '../src/services/DepartmentService';
import { PerformanceService } from '../src/services/PerformanceService';
import { DepartmentRepository } from '../src/repositories/DepartmentRepository';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { PerformanceRepository } from '../src/repositories/PerformanceRepository';
import { ConflictError, NotFoundError } from '../src/utils/errors';
import { admin, employeeUser, fakeDoc, mockOf } from './helpers';

describe('DepartmentService', () => {
  it('refuses to delete a department that still has employees', async () => {
    const departments = mockOf<DepartmentRepository>({ findById: jest.fn().mockResolvedValue(fakeDoc({ name: 'Sales' })), delete: jest.fn() });
    const employees = mockOf<EmployeeRepository>({ countInDepartment: jest.fn().mockResolvedValue(3) });
    const service = new DepartmentService(departments, employees);
    await expect(service.delete('d1')).rejects.toBeInstanceOf(ConflictError);
    expect(departments.delete).not.toHaveBeenCalled();
  });

  it('cascades a rename to employees', async () => {
    const current = fakeDoc({ name: 'HR' });
    const departments = mockOf<DepartmentRepository>({
      findById: jest.fn().mockResolvedValue(current),
      findByName: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue(fakeDoc({ name: 'People' })),
    });
    const employees = mockOf<EmployeeRepository>({ renameDepartment: jest.fn().mockResolvedValue(25) });
    await new DepartmentService(departments, employees).update(current.id, { name: 'People' });
    expect(employees.renameDepartment).toHaveBeenCalledWith('HR', 'People');
  });
});

describe('PerformanceService', () => {
  function setup() {
    const reviews = mockOf<PerformanceRepository>({
      exists: jest.fn().mockResolvedValue(false),
      create: jest.fn(async (d) => fakeDoc(d)),
      findById: jest.fn(async () => fakeDoc({ rating: 4 })),
      findAll: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 10, totalPages: 1 }),
    });
    const employees = mockOf<EmployeeRepository>({ findById: jest.fn().mockResolvedValue(fakeDoc({})) });
    return { reviews, employees, service: new PerformanceService(reviews, employees) };
  }

  it('creates one review per employee and cycle', async () => {
    const { service, reviews } = setup();
    await service.create({ employeeId: 'e1', cycle: '2026 H2', rating: 4, goals: [{ title: 'Ship v2', completed: false }] });
    expect(reviews.create).toHaveBeenCalledWith(expect.objectContaining({ cycle: '2026 H2', rating: 4 }));
    reviews.exists.mockResolvedValueOnce(true);
    await expect(service.create({ employeeId: 'e1', cycle: '2026 H2', rating: 3 })).rejects.toBeInstanceOf(ConflictError);
  });

  it('requires an existing employee', async () => {
    const { service, employees } = setup();
    employees.findById.mockResolvedValueOnce(null);
    await expect(service.create({ employeeId: 'nope', cycle: '2026 H2', rating: 3 })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('only shows employees their own reviews', async () => {
    const { service, reviews } = setup();
    await service.list({}, employeeUser('me'));
    expect(reviews.findAll.mock.calls[0][0].filter.employee).toBe('me');
    await service.list({ cycle: '2026 H1' }, admin);
    expect(reviews.findAll.mock.calls[1][0].filter).toEqual({ cycle: '2026 H1' });
  });
});
