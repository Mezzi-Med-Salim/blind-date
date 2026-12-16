import { LeaveService } from '../src/services/LeaveService';
import { LeaveRepository } from '../src/repositories/LeaveRepository';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { SettingsRepository } from '../src/repositories/SettingsRepository';
import { DEFAULT_LEAVE_TYPES } from '../src/models';
import { ForbiddenError, ValidationError } from '../src/utils/errors';
import { admin, employeeUser, fakeDoc, mockNotifications, mockOf } from './helpers';

function setup() {
  const employee = fakeDoc({ firstName: 'Mia', lastName: 'Chen', status: 'Active' });
  const leaves = mockOf<LeaveRepository>({
    findOverlapping: jest.fn().mockResolvedValue(null),
    usedDays: jest.fn().mockResolvedValue([]),
    create: jest.fn(async (data) => fakeDoc(data)),
    findById: jest.fn(),
    update: jest.fn().mockResolvedValue({}),
    count: jest.fn().mockResolvedValue(0),
    delete: jest.fn().mockResolvedValue({}),
    findAll: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, limit: 10, totalPages: 1 }),
  });
  const employees = mockOf<EmployeeRepository>({ findById: jest.fn().mockResolvedValue(employee), update: jest.fn() });
  const settings = mockOf<SettingsRepository>({ getOrCreate: jest.fn().mockResolvedValue({ leaveTypes: DEFAULT_LEAVE_TYPES }) });
  const notifications = mockNotifications();
  const service = new LeaveService(leaves, employees, settings, notifications);
  return { employee, leaves, employees, notifications, service };
}

describe('LeaveService', () => {
  it('creates a pending request counting only working days', async () => {
    const { service, leaves, employee, notifications } = setup();
    leaves.findById.mockImplementation(async () => fakeDoc({ status: 'Pending' }));
    // Fri 2027-01-08 -> Tue 2027-01-12 = 3 working days
    await service.create({ employeeId: employee.id, type: 'Annual', startDate: '2027-01-08', endDate: '2027-01-12' }, admin);
    expect(leaves.create).toHaveBeenCalledWith(expect.objectContaining({ days: 3, status: 'Pending', type: 'Annual' }));
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'leave.requested' }));
  });

  it('forces employees to request leave for themselves', async () => {
    const { service, employees, leaves, employee } = setup();
    leaves.findById.mockResolvedValue(fakeDoc({}));
    await service.create(
      { employeeId: 'someone-else', type: 'Sick', startDate: '2027-01-11', endDate: '2027-01-11' },
      employeeUser(employee.id),
    );
    expect(employees.findById).toHaveBeenCalledWith(employee.id);
  });

  it('validates date order, overlaps and remaining balance', async () => {
    const { service, leaves, employee } = setup();
    const base = { employeeId: employee.id, type: 'Personal' as const };
    await expect(service.create({ ...base, startDate: '2027-01-12', endDate: '2027-01-11' }, admin)).rejects.toThrow('End date');
    await expect(service.create({ ...base, startDate: '2027-01-09', endDate: '2027-01-10' }, admin)).rejects.toThrow('no working days');

    leaves.findOverlapping.mockResolvedValueOnce(fakeDoc({}));
    await expect(service.create({ ...base, startDate: '2027-01-11', endDate: '2027-01-11' }, admin)).rejects.toThrow('overlaps');

    leaves.usedDays.mockResolvedValueOnce([{ employee: employee.id, type: 'Personal', days: 5 }]);
    await expect(service.create({ ...base, startDate: '2027-01-11', endDate: '2027-01-11' }, admin)).rejects.toThrow('Insufficient');
  });

  it('computes balances from settings entitlements', async () => {
    const { service, leaves, employee } = setup();
    leaves.usedDays.mockResolvedValue([{ employee: employee.id, type: 'Annual', days: 6 }]);
    const balance = await service.balanceFor(employee.id);
    expect(balance.Annual).toEqual({ entitled: 21, used: 6, remaining: 15 });
    expect(balance.Sick.remaining).toBe(10);
  });

  it('approves a pending request and notifies the employee', async () => {
    const { service, leaves, notifications, employee } = setup();
    const leave = fakeDoc({
      employee: employee._id,
      type: 'Annual',
      status: 'Pending',
      startDate: new Date('2027-01-11'),
      endDate: new Date('2027-01-12'),
    });
    leaves.findById.mockResolvedValue(leave);
    await service.approve(leave.id, admin);
    expect(leaves.update).toHaveBeenCalledWith(leave.id, { $set: expect.objectContaining({ status: 'Approved', reviewedBy: admin.id }) });
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'leave.approved', recipientEmployee: employee.id, level: 'success' }),
    );
  });

  it('refuses to review a request twice', async () => {
    const { service, leaves } = setup();
    leaves.findById.mockResolvedValue(fakeDoc({ status: 'Approved' }));
    await expect(service.reject('x', admin)).rejects.toBeInstanceOf(ValidationError);
  });

  it('prevents employees from cancelling other people\'s requests', async () => {
    const { service, leaves, employee } = setup();
    leaves.findById.mockResolvedValue(fakeDoc({ employee: { toString: () => 'other' }, status: 'Pending' }));
    await expect(service.delete('x', employeeUser(employee.id))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('scopes listing to the employee for the Employee role', async () => {
    const { service, leaves, employee } = setup();
    await service.list({ employee: 'other' }, employeeUser(employee.id));
    expect(leaves.findAll.mock.calls[0][0].filter.employee).toBe(employee.id);
  });
});
