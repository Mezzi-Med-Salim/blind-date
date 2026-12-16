import { DashboardService } from '../src/services/DashboardService';
import { EmployeeRepository } from '../src/repositories/EmployeeRepository';
import { AttendanceRepository } from '../src/repositories/AttendanceRepository';
import { LeaveRepository } from '../src/repositories/LeaveRepository';
import { JobPositionRepository } from '../src/repositories/JobPositionRepository';
import { PeriodUtils } from '../src/utils/dates';
import { mockOf } from './helpers';

describe('DashboardService', () => {
  it('groups small departments into "Others" with percentages summing to 100', () => {
    const slices = DashboardService.groupDepartments([
      { department: 'Technology', count: 79 },
      { department: 'Marketing', count: 45 },
      { department: 'Sales', count: 40 },
      { department: 'HR', count: 25 },
      { department: 'Finance', count: 22 },
      { department: 'Operations', count: 15 },
      { department: 'Customer Support', count: 14 },
      { department: 'Legal', count: 8 },
    ]);
    expect(slices.map((s) => [s.name, s.percentage])).toEqual([
      ['Technology', 32],
      ['Marketing', 18],
      ['Sales', 16],
      ['HR', 10],
      ['Finance', 9],
      ['Others', 15],
    ]);
    expect(slices.find((s) => s.name === 'Others')?.count).toBe(37);
  });

  it('computes KPIs with % change against the previous period', async () => {
    const employees = mockOf<EmployeeRepository>({
      countActive: jest.fn().mockResolvedValue(248),
      countActiveAt: jest.fn().mockResolvedValue(236),
      countByDepartment: jest.fn().mockResolvedValue([{ department: 'Technology', count: 248 }]),
      findRecent: jest.fn().mockResolvedValue([]),
    });
    const attendance = mockOf<AttendanceRepository>({
      countPresentOn: jest.fn().mockResolvedValue(232),
      countByStatus: jest.fn().mockResolvedValue({ Present: 4000, Late: 470, Absent: 100 }),
      countDistinctDays: jest.fn().mockResolvedValue(20),
    });
    const leaves = mockOf<LeaveRepository>({
      countOnLeaveAt: jest.fn().mockResolvedValue(12),
      averageOnLeave: jest.fn().mockResolvedValue(13),
      findUpcoming: jest.fn().mockResolvedValue([]),
    });
    const positions = mockOf<JobPositionRepository>({
      countOpen: jest.fn().mockResolvedValue(8),
      countOpenAt: jest.fn().mockResolvedValue(7),
    });
    const service = new DashboardService(employees, attendance, leaves, positions);
    const stats = await service.getStats('month', new Date('2026-12-16T10:00:00Z'));

    expect(stats.totalEmployees).toEqual({ value: 248, previous: 236, change: 5.1 });
    expect(stats.presentToday).toEqual({ value: 232, previous: 224, change: 3.6 });
    expect(stats.onLeave).toEqual({ value: 12, previous: 13, change: -7.7 });
    expect(stats.openPositions).toEqual({ value: 8, previous: 7, change: 14.3 });
    expect(stats.headcountTrend.map((p) => p.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  });

  it('handles a zero previous value', () => {
    expect(PeriodUtils.percentChange(5, 0)).toBe(100);
    expect(PeriodUtils.percentChange(0, 0)).toBe(0);
  });
});
