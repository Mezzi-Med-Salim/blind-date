import {
  AttendanceApi,
  AuthApi,
  CandidateApi,
  DashboardApi,
  DepartmentApi,
  EmployeeApi,
  LeaveApi,
  NotificationApi,
  PayrollApi,
  PerformanceApi,
  PositionApi,
  SettingsApi,
} from './modules';

export { ApiClient, TokenStorage } from './ApiClient';
export { BaseApi } from './BaseApi';

export const authApi = new AuthApi();
export const employeeApi = new EmployeeApi();
export const departmentApi = new DepartmentApi();
export const attendanceApi = new AttendanceApi();
export const leaveApi = new LeaveApi();
export const payrollApi = new PayrollApi();
export const performanceApi = new PerformanceApi();
export const positionApi = new PositionApi();
export const candidateApi = new CandidateApi();
export const dashboardApi = new DashboardApi();
export const notificationApi = new NotificationApi();
export const settingsApi = new SettingsApi();
