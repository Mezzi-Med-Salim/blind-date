import { PayrollService } from '../src/services/PayrollService';
import { PayrollRepository } from '../src/repositories/PayrollRepository';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { AttendanceRepository } from '../src/repositories/AttendanceRepository';
import { PayrollCalculator, SocialSecurityStrategy } from '../src/patterns/payroll';
import { ValidationError } from '../src/utils/errors';
import { fakeDoc, mockNotifications, mockOf } from './helpers';

function setup() {
  const alice = fakeDoc({ salary: 120000, joinDate: new Date('2024-01-01') });
  const bob = fakeDoc({ salary: 60000, joinDate: new Date('2025-06-01') });
  const payrolls = mockOf<PayrollRepository>({
    upsertMany: jest.fn().mockResolvedValue(1),
    findPaidEmployeeIds: jest.fn().mockResolvedValue([bob.id]),
    updateMany: jest.fn().mockResolvedValue(3),
  });
  const employees = mockOf<EmployeeRepository>({ find: jest.fn().mockResolvedValue([alice, bob]) });
  const attendance = mockOf<AttendanceRepository>({
    summaryByEmployee: jest.fn().mockResolvedValue([{ employee: alice.id, Present: 18, Late: 0, Absent: 2 }]),
  });
  const calculator = new PayrollCalculator([new SocialSecurityStrategy(0.1)]);
  const notifications = mockNotifications();
  const service = new PayrollService(payrolls, employees, attendance, calculator, notifications);
  return { alice, bob, payrolls, notifications, service };
}

describe('PayrollService', () => {
  const now = new Date('2026-12-16T12:00:00Z');

  it('generates payslips for unpaid employees using the calculator', async () => {
    const { service, payrolls, alice, notifications } = setup();
    const result = await service.run('2026-11', now);
    expect(result).toEqual({ month: '2026-11', processed: 1, skippedPaid: 1, totalNet: 9000 });
    const [records] = payrolls.upsertMany.mock.calls[0];
    expect(records).toHaveLength(1);
    expect(records[0]).toEqual(
      expect.objectContaining({ employee: alice._id, month: '2026-11', base: 10000, deductions: 1000, net: 9000, status: 'Processed' }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'payroll.processed' }));
  });

  it('rejects malformed and future months', async () => {
    const { service } = setup();
    await expect(service.run('2026-13', now)).rejects.toBeInstanceOf(ValidationError);
    await expect(service.run('2027-02', now)).rejects.toThrow('future');
  });

  it('marks a whole month as paid', async () => {
    const { service, payrolls } = setup();
    await expect(service.markMonthPaid('2026-11')).resolves.toEqual({ updated: 3 });
    expect(payrolls.updateMany).toHaveBeenCalledWith(
      { month: '2026-11', status: { $ne: 'Paid' } },
      { $set: expect.objectContaining({ status: 'Paid' }) },
    );
  });
});
