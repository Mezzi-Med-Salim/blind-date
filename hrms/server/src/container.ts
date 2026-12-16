import { Config } from './config/Config';
import {
  AttendanceRepository,
  CandidateRepository,
  DepartmentRepository,
  EmployeeRepository,
  JobPositionRepository,
  LeaveRepository,
  NotificationRepository,
  PayrollRepository,
  PerformanceRepository,
  SettingsRepository,
  UserRepository,
} from './repositories';
import {
  AttendanceService,
  AuthService,
  DashboardService,
  DepartmentService,
  EmployeeService,
  LeaveService,
  NotificationService,
  PayrollService,
  PerformanceService,
  RecruitmentService,
  ReportService,
  SettingsService,
} from './services';
import {
  AttendanceController,
  AuthController,
  DashboardController,
  DepartmentController,
  EmployeeController,
  LeaveController,
  NotificationController,
  PayrollController,
  PerformanceController,
  RecruitmentController,
  SettingsController,
} from './controllers';
import {
  AttendanceRouter,
  AuthRouter,
  BaseRouter,
  DashboardRouter,
  DepartmentRouter,
  EmployeeRouter,
  LeaveRouter,
  NotificationRouter,
  PayrollRouter,
  PerformanceRouter,
  RecruitmentRouter,
  ReportRouter,
  SettingsRouter,
} from './routes';
import { AuthMiddleware } from './middlewares';
import { PayrollCalculator } from './patterns/payroll';
import { EmailNotificationObserver, InAppNotificationObserver } from './patterns/observer';
import { BcryptHasher, JwtTokenProvider } from './utils/security';

/** Composition root: wires repositories -> services -> controllers -> routers. */
export class Container {
  readonly repositories = {
    users: new UserRepository(),
    employees: new EmployeeRepository(),
    departments: new DepartmentRepository(),
    attendance: new AttendanceRepository(),
    leaves: new LeaveRepository(),
    payrolls: new PayrollRepository(),
    performance: new PerformanceRepository(),
    positions: new JobPositionRepository(),
    candidates: new CandidateRepository(),
    notifications: new NotificationRepository(),
    settings: new SettingsRepository(),
  };

  readonly hasher = new BcryptHasher();
  readonly tokens = new JwtTokenProvider(Config.jwtSecret, Config.jwtExpiresIn);
  readonly payrollCalculator = PayrollCalculator.withDefaults();

  readonly services: {
    notifications: NotificationService;
    auth: AuthService;
    employees: EmployeeService;
    departments: DepartmentService;
    attendance: AttendanceService;
    leaves: LeaveService;
    payroll: PayrollService;
    performance: PerformanceService;
    recruitment: RecruitmentService;
    dashboard: DashboardService;
    reports: ReportService;
    settings: SettingsService;
  };

  readonly authMiddleware: AuthMiddleware;

  constructor() {
    const r = this.repositories;

    const notifications = new NotificationService(r.notifications);
    notifications.attach(new InAppNotificationObserver(r.notifications));
    notifications.attach(new EmailNotificationObserver());

    this.services = {
      notifications,
      auth: new AuthService(r.users, r.employees, this.hasher, this.tokens),
      employees: new EmployeeService(r.employees, r.departments, notifications, [
        (id) => r.attendance.deleteMany({ employee: id }),
        (id) => r.leaves.deleteMany({ employee: id }),
        (id) => r.payrolls.deleteMany({ employee: id }),
        (id) => r.performance.deleteMany({ employee: id }),
        (id) => r.departments.updateMany({ manager: id }, { $set: { manager: null } }),
        (id) => r.users.updateMany({ employeeRef: id }, { $set: { employeeRef: null } }),
      ]),
      departments: new DepartmentService(r.departments, r.employees),
      attendance: new AttendanceService(r.attendance, r.employees, r.leaves),
      leaves: new LeaveService(r.leaves, r.employees, r.settings, notifications),
      payroll: new PayrollService(r.payrolls, r.employees, r.attendance, this.payrollCalculator, notifications),
      performance: new PerformanceService(r.performance, r.employees),
      recruitment: new RecruitmentService(r.positions, r.candidates, notifications),
      dashboard: new DashboardService(r.employees, r.attendance, r.leaves, r.positions),
      reports: new ReportService(r.employees, r.attendance, r.leaves),
      settings: new SettingsService(r.settings),
    };

    this.authMiddleware = new AuthMiddleware(this.services.auth);
  }

  createRouters(): BaseRouter[] {
    const s = this.services;
    const auth = this.authMiddleware;
    const dashboardController = new DashboardController(s.dashboard, s.reports);
    return [
      new AuthRouter(new AuthController(s.auth), auth),
      new EmployeeRouter(new EmployeeController(s.employees), auth),
      new DepartmentRouter(new DepartmentController(s.departments), auth),
      new AttendanceRouter(new AttendanceController(s.attendance), auth),
      new LeaveRouter(new LeaveController(s.leaves), auth),
      new PayrollRouter(new PayrollController(s.payroll), auth),
      new PerformanceRouter(new PerformanceController(s.performance), auth),
      new RecruitmentRouter(new RecruitmentController(s.recruitment), auth),
      new DashboardRouter(dashboardController, auth),
      new ReportRouter(dashboardController, auth),
      new NotificationRouter(new NotificationController(s.notifications), auth),
      new SettingsRouter(new SettingsController(s.settings), auth),
    ];
  }
}
