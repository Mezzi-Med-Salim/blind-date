import { AttendanceService } from '../src/services/AttendanceService';
import { AttendanceRepository } from '../src/repositories/AttendanceRepository';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { LeaveRepository } from '../src/repositories/LeaveRepository';
import { NotFoundError, ValidationError } from '../src/utils/errors';
import { fakeDoc, mockOf } from './helpers';

function setup() {
  const attendance = mockOf<AttendanceRepository>({
    upsert: jest.fn().mockResolvedValue({}),
    findByDate: jest.fn().mockResolvedValue([]),
  });
  const employees = mockOf<EmployeeRepository>({ findById: jest.fn(), find: jest.fn() });
  const leaves = mockOf<LeaveRepository>({ findActiveOn: jest.fn().mockResolvedValue([]) });
  return { attendance, employees, leaves, service: new AttendanceService(attendance, employees, leaves) };
}

describe('AttendanceService', () => {
  it('applies default check-in times and clears them for absences', async () => {
    const { service, employees, attendance } = setup();
    employees.findById.mockResolvedValue(fakeDoc({}));
    await service.mark({ employeeId: 'e1', date: '2026-01-05', status: 'Late' });
    expect(attendance.upsert).toHaveBeenCalledWith('e1', new Date('2026-01-05T00:00:00Z'), {
      status: 'Late',
      checkIn: '09:35',
      checkOut: '17:45',
    });
    await service.mark({ employeeId: 'e1', date: '2026-01-05', status: 'Absent', checkIn: '09:00' });
    expect(attendance.upsert).toHaveBeenLastCalledWith('e1', expect.any(Date), { status: 'Absent', checkIn: '', checkOut: '' });
  });

  it('rejects future dates and unknown employees', async () => {
    const { service, employees } = setup();
    await expect(service.mark({ employeeId: 'e1', date: '2999-01-01', status: 'Present' })).rejects.toBeInstanceOf(ValidationError);
    employees.findById.mockResolvedValue(null);
    await expect(service.mark({ employeeId: 'e1', date: '2026-01-05', status: 'Present' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('builds a daily sheet with on-leave and unmarked employees', async () => {
    const { service, employees, attendance, leaves } = setup();
    const a = fakeDoc({ firstName: 'Ann', lastName: 'Lee', department: 'HR' });
    const b = fakeDoc({ firstName: 'Bo', lastName: 'Kim', department: 'Sales' });
    const c = fakeDoc({ firstName: 'Cy', lastName: 'Diaz', department: 'Sales' });
    employees.find.mockResolvedValue([a, b, c]);
    attendance.findByDate.mockResolvedValue([fakeDoc({ employee: a._id, status: 'Present', checkIn: '08:50', checkOut: '17:00' })]);
    leaves.findActiveOn.mockResolvedValue([{ employee: { _id: b._id } }]);
    const sheet = await service.getDaily('2026-12-16');
    expect(sheet.rows.map((r) => r.status)).toEqual(['Present', 'On Leave', 'Unmarked']);
    expect(sheet.summary).toEqual({ Present: 1, Absent: 0, Late: 0, 'On Leave': 1, Unmarked: 1 });
  });
});
