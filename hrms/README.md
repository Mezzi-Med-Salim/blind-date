# HRMS — Human Resource Management System (MERN)

A full-stack HR management system: a **layered, object-oriented Express + MongoDB API** (TypeScript) and a
**React 18 + Vite dashboard** (Tailwind, shadcn/ui-style components, Recharts, TanStack Query).

Modules: Dashboard · Employees · Departments · Attendance · Leave Management · Payroll · Performance ·
Recruitment (kanban) · Reports · Settings · Notifications.

```
hrms/
├── package.json          # root scripts: npm run dev / seed / test / build (concurrently)
├── docker-compose.yml    # MongoDB + API + client (nginx)
├── .env.example
├── server/               # Express + Mongoose API (TypeScript, OOP / SOLID)
└── client/               # React + Vite + Tailwind SPA
```

---

## Quick start (local)

Prerequisites: **Node.js 20+** and a **MongoDB 6+** instance (local install, Atlas, or `docker compose up -d mongo`).

```bash
cd hrms
npm install                      # installs root, server and client dependencies
cp .env.example server/.env      # adjust MONGO_URI / JWT_SECRET if needed
docker compose up -d mongo       # skip if you already run MongoDB on localhost:27017
npm run seed                     # loads the demo organisation (drops existing HRMS data)
npm run dev                      # API on http://localhost:5000, client on http://localhost:5173
```

Open **http://localhost:5173** and sign in with one of the demo accounts (also clickable on the login page):

| Role     | Email                | Password       | Can access                                                   |
|----------|----------------------|----------------|--------------------------------------------------------------|
| Admin    | `admin@hrms.com`     | `Admin123!`    | Everything, including registering users                       |
| HR       | `hr@hrms.com`        | `Hr123456!`    | All HR modules                                                |
| Employee | `employee@hrms.com`  | `Employee123!` | Own leaves & balances, own payslips, own reviews, profile     |

### Root scripts

| Command             | What it does                                              |
|---------------------|-----------------------------------------------------------|
| `npm run dev`       | Runs API (`tsx watch`) and Vite dev server together        |
| `npm run seed`      | Seeds the database (`server/src/seed/seed.ts`)             |
| `npm test`          | Jest unit tests for the services and design patterns       |
| `npm run build`     | Compiles the API to `server/dist` and builds `client/dist` |
| `npm run typecheck` | `tsc --noEmit` for both packages                           |

### Environment variables (`server/.env`)

| Variable         | Default                             | Description                                           |
|------------------|-------------------------------------|-------------------------------------------------------|
| `PORT`           | `5000`                              | API port                                              |
| `NODE_ENV`       | `development`                       | `production` switches request logs to combined format |
| `MONGO_URI`      | `mongodb://localhost:27017/hrms`    | MongoDB connection string                             |
| `JWT_SECRET`     | —                                   | Secret used to sign access tokens (**change it**)     |
| `JWT_EXPIRES_IN` | `1d`                                | Token lifetime                                        |
| `CLIENT_URL`     | `http://localhost:5173`             | Allowed CORS origin                                   |
| `SEED_ON_START`  | `false`                             | Seed automatically on boot when the DB has no users   |

The client reads `VITE_API_URL` (default `/api`) and, in dev, proxies `/api` to `VITE_PROXY_TARGET`
(default `http://localhost:5000`) — see `client/.env.example`.

## Run everything with Docker

```bash
cd hrms
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build
```

* Client: **http://localhost:8080** (nginx serves the SPA and proxies `/api` to the API container)
* API: http://localhost:5000/api/health
* MongoDB: localhost:27017 (data kept in the `mongo-data` volume)

The API container starts with `SEED_ON_START=true`, so the demo data is created the first time the database
is empty. To start over: `docker compose down -v`.

## Seed data

`Seeder` (`server/src/seed/Seeder.ts`) uses a fixed-seed PRNG, so every run produces the same organisation,
dated relative to "today":

* **248 active employees** split across departments so the dashboard donut reads
  Technology 32 %, Marketing 18 %, Sales 16 %, HR 10 %, Finance 9 %, Others 15 %; plus 12 former (terminated) employees
* Join dates shaped so headcount grows from ~207 six months ago to 248 now
* **6 months of weekday attendance** (today: 232 present, 4 absent, 12 on leave)
* **12 employees on approved leave today**, upcoming and pending requests, and a realistic leave history
* Payroll for the last 3 months (generated through `PayrollService` and marked paid)
* 3 performance-review cycles, **8 open positions** (+ closed / on-hold ones) and 36 candidates across the pipeline
* Users `admin@hrms.com`, `hr@hrms.com`, `employee@hrms.com` and some initial notifications

> `npm run seed` wipes the HRMS collections before inserting. Do not run it against a database with real data.

## Tests

```bash
npm test            # from hrms/, or `npm test` inside server/
```

Jest + ts-jest unit tests (`server/tests`) cover every service with mocked repositories (no database needed):
Auth, Employee, Department, Attendance, Leave, Payroll, Performance, Recruitment, Dashboard, plus the
`PayrollCalculator` strategies and the `NotificationService` observer.

---

## Architecture

### Backend layers

```
HTTP ─► Router ─► Middlewares (Auth → Role → Zod validation) ─► Controller ─► Service ─► Repository ─► Mongoose Model
                                                                     │
                                                  ErrorHandler ◄─────┘ (AppError subclasses, Zod, Mongo errors)
```

* **Models** (`src/models`) — Mongoose schemas and TypeScript interfaces. JSON output exposes `id`, hides `_id`, `__v` and passwords.
* **Repositories** (`src/repositories`) — `BaseRepository<T>` implements generic CRUD and pagination; concrete repositories add
  aggregate queries (department counts, attendance summaries, overlapping leaves…). Only repositories touch Mongoose.
* **Services** (`src/services`) — business rules. Every dependency (repositories, hasher, token provider,
  calculator, notification subject) is injected through the constructor, so services are unit-tested with mocks.
* **Controllers** (`src/controllers`) — `BaseController` wraps handlers (async errors → `next`), and provides
  `ok / created / paginated / noContent` helpers so every response uses the envelope
  `{ success, message?, data, meta? }`.
* **Routers** (`src/routes`) — one `BaseRouter` subclass per module wiring paths, middlewares and controller methods.
* **Middlewares** — `AuthMiddleware` (JWT bearer), `RoleMiddleware` (`allow(...roles)`, `staff`, `adminOnly`),
  `ValidationMiddleware` (Zod schemas for params/query/body), `ErrorHandler`.
* **Composition root** — `Container` (`src/container.ts`) builds the whole object graph once; `App` configures Express;
  `Server` handles startup, optional seeding and graceful shutdown; `Database` is a singleton connection manager.

### Design patterns

| Pattern     | Where                                                                                              |
|-------------|----------------------------------------------------------------------------------------------------|
| Repository  | `BaseRepository<T>` + 11 concrete repositories                                                     |
| Strategy    | `PayrollCalculator` composes `PayComponentStrategy` objects (housing, transport, seniority allowances; income tax, social security, absence and lateness deductions). Add a rule by adding a class — the calculator is closed for modification. |
| Observer    | `NotificationService` is a `Subject`; `InAppNotificationObserver` stores notifications, `EmailNotificationObserver` logs outgoing e-mails. Services publish `leave.requested/approved/rejected`, `employee.created`, `payroll.processed`, `candidate.hired`. |
| Singleton   | `Database` (server), `ApiClient` (client)                                                          |
| Dependency injection | Constructor injection everywhere, assembled in `Container`                                |
| Template method | `BaseController.handle`, `BaseRouter.build`                                                    |

### UML class diagram

```mermaid
classDiagram
    direction LR

    class App {
      -express: Express
      +constructor(container: Container)
      +connectDatabase() Promise~void~
    }
    class Server {
      -app: App
      +start() Promise~void~
      +stop() Promise~void~
    }
    class Database {
      -instance$: Database
      +getInstance()$ Database
      +connect(uri) Promise~void~
      +disconnect() Promise~void~
      +isConnected() boolean
    }
    class Container {
      +repositories
      +services
      +routers: BaseRouter[]
      +authMiddleware: AuthMiddleware
    }
    Server --> App
    Server --> Container
    App --> Database
    App --> Container

    class BaseRepository~T~ {
      <<abstract>>
      #model: Model~T~
      +create(data) T
      +createMany(data) T[]
      +findById(id) T
      +findOne(filter) T
      +find(filter, options) T[]
      +findAll(filter, options) PaginatedResult~T~
      +update(id, data) T
      +delete(id) boolean
      +count(filter) number
      +exists(filter) boolean
    }
    class EmployeeRepository
    class UserRepository
    class DepartmentRepository
    class AttendanceRepository
    class LeaveRepository
    class PayrollRepository
    class PerformanceRepository
    class JobPositionRepository
    class CandidateRepository
    class NotificationRepository
    class SettingsRepository
    BaseRepository <|-- EmployeeRepository
    BaseRepository <|-- UserRepository
    BaseRepository <|-- DepartmentRepository
    BaseRepository <|-- AttendanceRepository
    BaseRepository <|-- LeaveRepository
    BaseRepository <|-- PayrollRepository
    BaseRepository <|-- PerformanceRepository
    BaseRepository <|-- JobPositionRepository
    BaseRepository <|-- CandidateRepository
    BaseRepository <|-- NotificationRepository
    BaseRepository <|-- SettingsRepository

    class PasswordHasher {
      <<interface>>
      +hash(plain) string
      +compare(plain, hash) boolean
    }
    class TokenProvider {
      <<interface>>
      +sign(payload) string
      +verify(token) TokenPayload
    }
    PasswordHasher <|.. BcryptHasher
    TokenProvider <|.. JwtTokenProvider

    class AuthService {
      +login(email, password) AuthResult
      +register(input) User
      +me(userId) User
      +changePassword(userId, current, next)
      +verifyToken(token) AuthUser
    }
    AuthService --> UserRepository
    AuthService --> EmployeeRepository
    AuthService --> PasswordHasher
    AuthService --> TokenProvider

    class EmployeeService {
      +list(query) PaginatedResult
      +search(q) Employee[]
      +getById(id) Employee
      +create(input) Employee
      +update(id, input) Employee
      +delete(id)
    }
    class DepartmentService
    class AttendanceService {
      +getDaily(date, search)
      +mark(input)
      +bulkMark(input)
      +monthlySummary(month)
    }
    class LeaveService {
      +list(query, user)
      +create(input, user)
      +approve(id, user)
      +reject(id, user, note)
      +balanceFor(employeeId)
    }
    class PayrollService {
      +run(month) RunPayrollResult
      +markPaid(id)
      +markMonthPaid(month)
    }
    class PerformanceService
    class RecruitmentService {
      +moveStage(id, stage)
    }
    class DashboardService {
      +getStats(period) DashboardStats
      +groupDepartments(counts)$ DepartmentSlice[]
    }
    class ReportService {
      +overview(months)
    }
    class SettingsService

    EmployeeService --> EmployeeRepository
    EmployeeService --> DepartmentRepository
    DepartmentService --> DepartmentRepository
    AttendanceService --> AttendanceRepository
    AttendanceService --> LeaveRepository
    LeaveService --> LeaveRepository
    LeaveService --> SettingsRepository
    PayrollService --> PayrollRepository
    PayrollService --> AttendanceRepository
    PayrollService --> PayrollCalculator
    PerformanceService --> PerformanceRepository
    RecruitmentService --> JobPositionRepository
    RecruitmentService --> CandidateRepository
    DashboardService --> EmployeeRepository
    DashboardService --> AttendanceRepository
    DashboardService --> LeaveRepository
    DashboardService --> JobPositionRepository
    ReportService --> EmployeeRepository
    SettingsService --> SettingsRepository

    class PayComponentStrategy {
      <<interface>>
      +name: string
      +kind: allowance|deduction
      +calculate(ctx: PayrollContext) number
    }
    class PayrollCalculator {
      -strategies: PayComponentStrategy[]
      +withDefaults()$ PayrollCalculator
      +addStrategy(s)
      +removeStrategy(name)
      +calculate(ctx) PayrollResult
    }
    PayrollCalculator o-- PayComponentStrategy
    PayComponentStrategy <|.. HousingAllowanceStrategy
    PayComponentStrategy <|.. TransportAllowanceStrategy
    PayComponentStrategy <|.. SeniorityAllowanceStrategy
    PayComponentStrategy <|.. IncomeTaxStrategy
    PayComponentStrategy <|.. SocialSecurityStrategy
    PayComponentStrategy <|.. AbsenceDeductionStrategy
    PayComponentStrategy <|.. LatenessDeductionStrategy

    class Subject~E~ {
      <<interface>>
      +attach(observer)
      +detach(observer)
      +notify(event)
    }
    class Observer~E~ {
      <<interface>>
      +update(event)
    }
    class NotificationService {
      -observers: Observer[]
      +listFor(user)
      +markRead(id, user)
      +markAllRead(user)
    }
    Subject <|.. NotificationService
    Observer <|.. InAppNotificationObserver
    Observer <|.. EmailNotificationObserver
    NotificationService o-- Observer
    InAppNotificationObserver --> NotificationRepository
    EmployeeService --> NotificationService
    LeaveService --> NotificationService
    PayrollService --> NotificationService
    RecruitmentService --> NotificationService

    class BaseController {
      <<abstract>>
      #handle(fn) RequestHandler
      #ok(res, data)
      #created(res, data)
      #paginated(res, result)
      #noContent(res)
    }
    BaseController <|-- AuthController
    BaseController <|-- EmployeeController
    BaseController <|-- DepartmentController
    BaseController <|-- AttendanceController
    BaseController <|-- LeaveController
    BaseController <|-- PayrollController
    BaseController <|-- PerformanceController
    BaseController <|-- RecruitmentController
    BaseController <|-- DashboardController
    BaseController <|-- NotificationController
    BaseController <|-- SettingsController
    EmployeeController --> EmployeeService
    DashboardController --> DashboardService
    DashboardController --> ReportService

    class BaseRouter {
      <<abstract>>
      +path: string
      +router: Router
      #registerRoutes()*
    }
    BaseRouter <|-- EmployeeRouter
    BaseRouter <|-- LeaveRouter
    BaseRouter <|-- PayrollRouter
    BaseRouter <|-- RecruitmentRouter
    BaseRouter <|-- DashboardRouter
    EmployeeRouter --> EmployeeController
    EmployeeRouter --> AuthMiddleware
    EmployeeRouter --> RoleMiddleware
    EmployeeRouter --> ValidationMiddleware

    class AuthMiddleware {
      +authenticate RequestHandler
    }
    class RoleMiddleware {
      +allow(...roles)$ RequestHandler
      +staff$ RequestHandler
      +adminOnly$ RequestHandler
    }
    class ValidationMiddleware {
      +validate(schemas)$ RequestHandler
    }
    class ErrorHandler {
      +notFound() RequestHandler
      +handle() ErrorRequestHandler
    }
    AuthMiddleware --> AuthService

    class AppError {
      +statusCode: number
      +details?
    }
    Error <|-- AppError
    AppError <|-- NotFoundError
    AppError <|-- ValidationError
    AppError <|-- UnauthorizedError
    AppError <|-- ForbiddenError
    AppError <|-- ConflictError
    ErrorHandler ..> AppError

    class Seeder {
      +run() SeedSummary
    }
    Seeder --> Container
```

### Frontend

* `ApiClient` — singleton Axios wrapper: attaches the JWT, unwraps the `{ success, data }` envelope, turns API
  errors into readable messages and signs the user out on 401.
* `BaseApi<T>` — generic `list / get / create / update / remove`; `EmployeeApi`, `LeaveApi`, `PayrollApi`, … extend it
  with module-specific calls (`approve`, `run`, `moveStage`, …).
* TanStack Query for caching and invalidation; mutations show sonner toasts; loading skeletons, empty and error states on every page.
* `AuthContext` + `ProtectedRoute` for role-based routing (Employees only see Leave, Payroll, Performance and Settings).
* Pages are lazy-loaded. Modals are bound to URL params (`/employees?new=1`, `/payroll?run=1`), which is how the
  dashboard quick actions and the top-bar "+" menu open them.
* Recruitment kanban uses `@dnd-kit/core`; CSV/PDF exports use `jspdf` + `jspdf-autotable`.

### How the dashboard KPIs are computed

All numbers come from `GET /api/dashboard/stats?period=week|month|quarter|year`, nothing is hard-coded:

| KPI             | Value                                         | Change compared with                                 |
|-----------------|-----------------------------------------------|------------------------------------------------------|
| Total Employees | Active (non-terminated) employees              | Headcount at the start of the selected period        |
| Present Today   | Attendance records `Present`/`Late` for today | Daily average over the period up to yesterday        |
| On Leave        | Approved leaves covering today                | Daily average on leave over the period               |
| Open Positions  | Positions with status `Open`                  | Open positions at the start of the period            |

The department donut groups the five largest departments and folds the rest into "Others" (percentages use
largest-remainder rounding so they sum to 100). The headcount trend is the active headcount at the end of each of
the last six months.

---

## API reference

Base URL `/api`. All routes except `POST /auth/login` and `GET /health` need `Authorization: Bearer <token>`.
**Staff** = Admin or HR. List endpoints accept `page`, `limit` and return `meta: { page, limit, total, totalPages }`.

### Auth & system

| Method | Path                    | Access   | Description                                  |
|--------|-------------------------|----------|----------------------------------------------|
| GET    | `/health`               | public   | Health check                                 |
| POST   | `/auth/login`           | public   | `{ email, password }` → `{ token, user }`    |
| POST   | `/auth/register`        | Admin    | Create a user (optionally linked to employee) |
| GET    | `/auth/me`              | any      | Current user                                 |
| PUT    | `/auth/me`              | any      | Update own name / email                      |
| PUT    | `/auth/me/password`     | any      | Change password                              |

### Employees & departments

| Method | Path                      | Access | Description                                                                 |
|--------|---------------------------|--------|-----------------------------------------------------------------------------|
| GET    | `/employees`              | staff  | List; `search`, `department`, `status` (`all` includes terminated), `sortBy`, `sortOrder` |
| GET    | `/employees/search?q=`    | staff  | Quick search for the global search box                                      |
| GET    | `/employees/:id`          | staff  | Employee details                                                            |
| POST   | `/employees`              | staff  | Create                                                                      |
| PUT    | `/employees/:id`          | staff  | Update                                                                      |
| DELETE | `/employees/:id`          | staff  | Delete (also removes attendance, leaves, payslips and reviews)              |
| GET    | `/departments`            | any    | Departments with employee counts                                            |
| GET    | `/departments/:id`        | any    | One department                                                              |
| POST   | `/departments`            | staff  | Create                                                                      |
| PUT    | `/departments/:id`        | staff  | Update (renames cascade to employees)                                       |
| DELETE | `/departments/:id`        | staff  | Delete (refused while employees are assigned)                               |

### Attendance

| Method | Path                           | Access | Description                                           |
|--------|--------------------------------|--------|-------------------------------------------------------|
| GET    | `/attendance?date=&search=`    | staff  | Daily sheet incl. On Leave / Unmarked rows and summary |
| GET    | `/attendance/summary?month=`   | staff  | Per-employee monthly summary and attendance rate       |
| GET    | `/attendance/employee/:id`     | staff  | Recent history for one employee                        |
| PUT    | `/attendance/mark`             | staff  | Upsert one record `{ employeeId, date, status, … }`    |
| POST   | `/attendance/bulk`             | staff  | Mark many employees at once                            |

### Leaves

| Method | Path                   | Access          | Description                                                        |
|--------|------------------------|-----------------|--------------------------------------------------------------------|
| GET    | `/leaves`              | any             | List (`status`, `type`, `search`); employees only see their own     |
| GET    | `/leaves/balances`     | staff           | Balances for all employees                                         |
| GET    | `/leaves/balance/me`   | any             | Own balance per leave type                                         |
| GET    | `/leaves/balance/:id`  | staff / self    | Balance for one employee (employees only their own)                |
| POST   | `/leaves`              | any             | Request leave (working days, overlap and balance checks)           |
| PATCH  | `/leaves/:id/approve`  | staff           | Approve (notifies the employee, updates On Leave status)            |
| PATCH  | `/leaves/:id/reject`   | staff           | Reject with optional note                                          |
| DELETE | `/leaves/:id`          | owner / staff   | Cancel a pending request (staff can delete any)                    |

### Payroll

| Method | Path                    | Access | Description                                                  |
|--------|-------------------------|--------|--------------------------------------------------------------|
| GET    | `/payroll`              | any    | Payslips (`month`, `status`, `search`); employees see their own |
| GET    | `/payroll/months`       | staff  | Totals per month                                             |
| GET    | `/payroll/:id`          | any    | Payslip with breakdown (own only for employees)              |
| POST   | `/payroll/run`          | staff  | Generate payslips for `{ month: "YYYY-MM" }` (skips paid ones) |
| PATCH  | `/payroll/pay-month`    | staff  | Mark every processed payslip of a month as paid              |
| PATCH  | `/payroll/:id/pay`      | staff  | Mark one payslip as paid                                     |
| DELETE | `/payroll/:id`          | staff  | Delete a payslip                                             |

### Performance

| Method | Path                      | Access | Description                                         |
|--------|---------------------------|--------|-----------------------------------------------------|
| GET    | `/performance`            | any    | Reviews (`cycle`, `search`); employees see their own |
| GET    | `/performance/cycles`     | staff  | Cycle summaries and rating distribution              |
| GET    | `/performance/:id`        | staff  | Review details                                      |
| POST   | `/performance`            | staff  | Create review                                       |
| PUT    | `/performance/:id`        | staff  | Update review                                       |
| DELETE | `/performance/:id`        | staff  | Delete review                                       |

### Recruitment

| Method | Path                                    | Access | Description                                   |
|--------|-----------------------------------------|--------|-----------------------------------------------|
| GET    | `/recruitment/positions`                | staff  | Positions with candidate counts               |
| POST   | `/recruitment/positions`                | staff  | Create                                        |
| PUT    | `/recruitment/positions/:id`            | staff  | Update (closing stamps `closedAt`)            |
| DELETE | `/recruitment/positions/:id`            | staff  | Delete with its candidates                    |
| GET    | `/recruitment/candidates`               | staff  | Candidates (`position`, `stage`, `search`)    |
| POST   | `/recruitment/candidates`               | staff  | Create                                        |
| PUT    | `/recruitment/candidates/:id`           | staff  | Update                                        |
| PATCH  | `/recruitment/candidates/:id/stage`     | staff  | Move on the kanban board (Hired notifies HR)  |
| DELETE | `/recruitment/candidates/:id`           | staff  | Delete                                        |

### Dashboard, reports, notifications, settings

| Method | Path                                | Access | Description                                                                 |
|--------|-------------------------------------|--------|-----------------------------------------------------------------------------|
| GET    | `/dashboard/stats?period=`          | staff  | KPIs with % change, employees by department, 6-month headcount trend, recent employees, upcoming leaves |
| GET    | `/reports/overview?months=`         | staff  | Headcount, joins/exits, turnover, attendance rate, leave usage (3–24 months) |
| GET    | `/notifications`                    | any    | Own notifications and unread count                                          |
| PATCH  | `/notifications/read-all`           | any    | Mark all as read                                                            |
| PATCH  | `/notifications/:id/read`           | any    | Mark one as read                                                            |
| GET    | `/settings`                         | any    | Company info and leave types                                                |
| PUT    | `/settings/company`                 | staff  | Update company info                                                         |
| PUT    | `/settings/leave-types`             | staff  | Update leave types and yearly allowances                                    |

### Errors

Errors use the same envelope with `success: false`:

```json
{
  "success": false,
  "message": "email: Invalid email",
  "details": [{ "path": "email", "message": "Invalid email" }]
}
```

| Status | When                                                     |
|--------|----------------------------------------------------------|
| 400    | Zod validation error, malformed id or JSON, business-rule violation such as an overlapping leave or insufficient balance (`ValidationError`) |
| 401    | Missing / invalid / expired token (`UnauthorizedError`)   |
| 403    | Role not allowed (`ForbiddenError`)                       |
| 404    | Unknown route or record (`NotFoundError`)                 |
| 409    | Duplicate key, e.g. an e-mail already in use (`ConflictError`) |
| 500    | Unexpected error (details logged, not returned)           |
