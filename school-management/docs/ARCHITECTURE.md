# School Management Dashboard — Architecture (Module 0)

> Status: **proposal, awaiting confirmation** before any code is generated.
> Language: **JavaScript ES2022 with native ES Modules** (`"type": "module"`), Node 20.
> Why not TypeScript: keeps the OOP concepts (classes, `#private`, `extends`, overrides) visible
> without type-system noise, which matters when you defend the project. JSDoc gives editor typing.

---

## 1. High-level view

```mermaid
flowchart LR
  subgraph Client [React 18 + Vite]
    UI[Pages / Features] --> Hooks[React Query hooks]
    Hooks --> ApiCls[StudentApi / DashboardApi ... extends BaseApi]
    ApiCls --> Axios[Axios instance<br/>withCredentials]
  end
  Axios -- "HTTPS /api/v1 (JWT httpOnly cookie or Bearer)" --> MW
  subgraph Server [Node 20 + Express]
    MW[helmet · cors · rate-limit · morgan · auth · rbac · Joi] --> R[Routes]
    R --> C[Controllers]
    C --> S[Services]
    S --> Rep[Repositories]
    Rep --> M[Mongoose Models]
    EH[Global error handler]:::err
  end
  M --> DB[(MongoDB)]
  classDef err fill:#fde2e2,stroke:#d33
```

### Request lifecycle

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as Router (studentRoutes)
  participant MW as auth → authorize('students:read') → validate(querySchema)
  participant C as StudentController.getAll
  participant S as StudentService.list
  participant Rp as StudentRepository.findAll
  participant DB as MongoDB
  B->>R: GET /api/v1/students?page=2&search=ali
  R->>MW: run middleware chain
  MW->>C: req (user, validated query)
  C->>S: list({ filter, page, limit, sort })
  S->>Rp: findAll(...)
  Rp->>DB: find().skip().limit() + countDocuments()
  DB-->>Rp: docs, total
  Rp-->>S: { items, total }
  S-->>C: { items, total }
  C-->>B: 200 { success, data, message, meta:{page,limit,total} }
  Note over C,B: Any thrown AppError → errorHandler → { success:false, message, errors }
```

---

## 2. Folder structure

### `/server`

```
server/
├── package.json
├── .env.example
├── jest.config.js
├── src/
│   ├── server.js                 # bootstrap: connect DB, start HTTP, graceful shutdown
│   ├── app.js                    # builds the Express app (exported for Supertest)
│   ├── config/
│   │   ├── env.js                # loads + validates .env with Joi (fail fast)
│   │   ├── database.js           # class Database (singleton connection manager)
│   │   ├── roles.js              # role → permissions matrix (RBAC)
│   │   └── container.js          # DI container: wires repos → services → controllers
│   ├── core/                     # framework-agnostic building blocks (abstractions)
│   │   ├── BaseRepository.js
│   │   ├── BaseService.js
│   │   ├── BaseController.js
│   │   ├── ApiResponse.js
│   │   └── createCrudRouter.js   # route factory (DRY for 11 CRUD resources)
│   ├── errors/
│   │   ├── AppError.js
│   │   ├── NotFoundError.js
│   │   ├── ValidationError.js
│   │   ├── UnauthorizedError.js
│   │   ├── ForbiddenError.js
│   │   ├── ConflictError.js      # duplicate key (e.g. email)
│   │   └── index.js
│   ├── middleware/
│   │   ├── authenticate.js       # verifies JWT (cookie or Bearer) → req.user
│   │   ├── authorize.js          # authorize('fees:write') using config/roles.js
│   │   ├── validate.js           # validate(schema, 'body'|'query'|'params')
│   │   ├── rateLimiter.js
│   │   ├── notFound.js
│   │   └── errorHandler.js       # single global handler (maps Mongoose/JWT errors → AppError)
│   ├── models/                   # Mongoose schemas only: fields, indexes, virtuals, hooks for hashing
│   │   ├── User.js  Student.js  Teacher.js  Class.js  Subject.js  Attendance.js
│   │   ├── Exam.js  Result.js  Fee.js  Timetable.js  Event.js  Notice.js  Activity.js
│   ├── repositories/             # data access; aggregation pipelines live here
│   │   ├── StudentRepository.js  ... one per model
│   ├── services/                 # business rules
│   │   ├── AuthService.js  StudentService.js  FeeService.js ... DashboardService.js
│   │   └── helpers/TokenService.js  PasswordHasher.js
│   ├── controllers/
│   │   ├── AuthController.js  StudentController.js ... DashboardController.js
│   ├── validators/               # Joi schemas per resource
│   │   ├── common.js (objectId, pagination)  student.validator.js ...
│   ├── routes/
│   │   ├── index.js              # mounts everything under /api/v1
│   │   ├── auth.routes.js  dashboard.routes.js
│   │   └── resources.routes.js   # uses createCrudRouter for the 11 resources
│   └── utils/
│       ├── grade.js              # marks → grade (A/B/C/D/Fail), single source of truth
│       └── dateRange.js
├── scripts/
│   └── seed.js                   # @faker-js/faker; ~1,250 students, 56 teachers, 42 classes ...
└── tests/
    ├── setup.js                  # mongodb-memory-server
    ├── unit/   (services with fake repositories injected — no DB)
    └── integration/ (Supertest on /api/v1/dashboard/* and auth)
```

### `/client`

```
client/
├── package.json  vite.config.js  tailwind.config.js  postcss.config.js  index.html  .env.example
└── src/
    ├── main.jsx  App.jsx  index.css
    ├── api/
    │   ├── httpClient.js         # Axios instance + 401 interceptor
    │   ├── BaseApi.js            # generic HTTP wrapper (#http, #basePath)
    │   ├── ResourceApi.js        # extends BaseApi: list/get/create/update/remove
    │   ├── StudentApi.js  TeacherApi.js ... (extend ResourceApi)
    │   ├── AuthApi.js  DashboardApi.js (extend BaseApi)
    │   └── index.js              # singletons: export const studentApi = new StudentApi()
    ├── context/AuthContext.jsx
    ├── hooks/                    # useDashboardStats, useClassStrength, useResource(api) ...
    ├── layouts/
    │   ├── MainLayout.jsx  Sidebar.jsx  Header.jsx
    ├── routes/ProtectedRoute.jsx # checks auth + allowed roles
    ├── components/
    │   ├── StatCard  ChartCard  DonutChart  BarChart  ProgressBar  DataTable
    │   ├── Badge  Dropdown  Avatar  Skeleton  EmptyState  ErrorState  Modal  Pagination
    ├── features/
    │   ├── dashboard/  (KpiRow, ClassStrengthCard, AttendanceCard, ExamResultsCard,
    │   │                FeeCollectionCard, TimetableCard, UpcomingEventsCard,
    │   │                RecentAdmissionsCard, RecentActivitiesCard)
    │   ├── students/ teachers/ classes/ subjects/ attendance/ exams/ results/ fees/ events/ notices/
    ├── pages/  DashboardPage  LoginPage  StudentsPage ... SettingsPage  LibraryPage (placeholder)  NotFoundPage
    ├── assets/school-building.svg
    └── utils/  formatters.js (currency, dates, relative time)  constants.js (subject colors)
```

---

## 3. UML class diagram (backend)

```mermaid
classDiagram
  direction TB

  %% ───────── Errors ─────────
  class AppError {
    +statusCode: number
    +isOperational: boolean
    +details: any
    +constructor(message, statusCode, details)
  }
  class NotFoundError
  class ValidationError
  class UnauthorizedError
  class ForbiddenError
  class ConflictError
  AppError <|-- NotFoundError
  AppError <|-- ValidationError
  AppError <|-- UnauthorizedError
  AppError <|-- ForbiddenError
  AppError <|-- ConflictError
  Error <|-- AppError

  %% ───────── Repositories ─────────
  class BaseRepository {
    <<abstract>>
    #model
    #searchFields: string[]
    #defaultPopulate
    +findAll(filter, options) Promise
    +findById(id, options)
    +findOne(filter)
    +create(data)
    +update(id, data)
    +delete(id)
    +count(filter)
    +aggregate(pipeline)
    #buildSearch(term)
  }
  class StudentRepository {
    +countByClassGrade()
    +findRecentAdmissions(limit)
  }
  class AttendanceRepository {
    +summary(from, to)
  }
  class ResultRepository {
    +gradeDistribution(examId)
  }
  class FeeRepository {
    +collectionTotals()
  }
  class TimetableRepository {
    +findByClass(classId)
  }
  class EventRepository {
    +findUpcoming(limit)
  }
  class UserRepository {
    +findByEmailWithPassword(email)
  }
  BaseRepository <|-- StudentRepository
  BaseRepository <|-- AttendanceRepository
  BaseRepository <|-- ResultRepository
  BaseRepository <|-- FeeRepository
  BaseRepository <|-- TimetableRepository
  BaseRepository <|-- EventRepository
  BaseRepository <|-- UserRepository
  BaseRepository <|-- TeacherRepository
  BaseRepository <|-- ClassRepository
  BaseRepository <|-- SubjectRepository
  BaseRepository <|-- ExamRepository
  BaseRepository <|-- NoticeRepository
  BaseRepository <|-- ActivityRepository

  %% ───────── Services ─────────
  class BaseService {
    <<abstract>>
    #repository
    #activityService
    +list(query)
    +getById(id)
    +create(data, user)
    +update(id, data, user)
    +remove(id, user)
    #beforeCreate(data)
    #beforeUpdate(id, data)
    #describe(action, doc) string
  }
  class StudentService {
    #beforeCreate(data)
    #describe(action, doc)
    +classStrength()
    +recentAdmissions(limit)
  }
  class FeeService {
    #beforeCreate(data)
    #beforeUpdate(id, data)
    +recordPayment(id, payment)
    +collectionSummary()
  }
  class ResultService {
    #beforeCreate(data)
    +gradeDistribution(examId)
  }
  class AttendanceService {
    +summary(range)
    +markBulk(classId, date, records)
  }
  class ActivityService {
    +log(type, message)
    +recent(limit)
  }
  class AuthService {
    -userRepository
    -hasher: PasswordHasher
    -tokens: TokenService
    +register(data)
    +login(email, password)
    +me(userId)
  }
  class DashboardService {
    -students: StudentService
    -teachers: TeacherService
    -classes: ClassService
    -attendance: AttendanceService
    -results: ResultService
    -fees: FeeService
    -timetable: TimetableService
    -events: EventService
    -activities: ActivityService
    +getStats()
    +getClassStrength()
    +getAttendanceSummary()
    +getExamResults(examId)
    +getFeeCollection()
    +getTimetable(classId)
    +getUpcomingEvents(limit)
    +getRecentAdmissions(limit)
    +getRecentActivities(limit)
  }
  BaseService <|-- StudentService
  BaseService <|-- FeeService
  BaseService <|-- ResultService
  BaseService <|-- AttendanceService
  BaseService <|-- ActivityService
  BaseService <|-- TeacherService
  BaseService <|-- ClassService
  BaseService <|-- TimetableService
  BaseService <|-- EventService
  BaseService o-- BaseRepository : injected
  BaseService o-- ActivityService : injected (audit log)
  DashboardService *-- StudentService
  DashboardService *-- AttendanceService
  DashboardService *-- ResultService
  DashboardService *-- FeeService
  DashboardService *-- ActivityService
  AuthService o-- UserRepository

  %% ───────── Controllers ─────────
  class BaseController {
    <<abstract>>
    #service
    +getAll(req, res)
    +getOne(req, res)
    +create(req, res)
    +update(req, res)
    +remove(req, res)
    #buildQuery(req) filter
  }
  class StudentController {
    #buildQuery(req)  classId,status,gender
  }
  class FeeController {
    +addPayment(req, res)
  }
  class DashboardController {
    -dashboardService
    +stats(req,res)
    +classStrength(req,res)
    +attendanceSummary(req,res)
    +examResults(req,res)
    +feeCollection(req,res)
    +timetable(req,res)
    +upcomingEvents(req,res)
    +recentAdmissions(req,res)
    +recentActivities(req,res)
  }
  class AuthController
  BaseController <|-- StudentController
  BaseController <|-- FeeController
  BaseController <|-- TeacherController
  BaseController <|-- AttendanceController
  BaseController o-- BaseService : injected
  DashboardController o-- DashboardService
  AuthController o-- AuthService

  class ApiResponse {
    +success: boolean
    +data
    +message: string
    +meta
    +static ok(res, data, message)
    +static created(res, data)
    +static paginated(res, items, page, limit, total)
  }
  BaseController ..> ApiResponse
  DashboardController ..> ApiResponse

  class Container {
    -registry: Map
    +register(name, factory)
    +resolve(name)
  }
  Container ..> BaseController : builds
```

### Frontend API classes

```mermaid
classDiagram
  class BaseApi {
    #http: AxiosInstance
    #basePath: string
    #get(path, params)
    #post(path, body)
    #put(path, body)
    #del(path)
    -unwrap(response)
  }
  class ResourceApi {
    +list(params)
    +get(id)
    +create(data)
    +update(id, data)
    +remove(id)
  }
  class StudentApi
  class FeeApi {
    +addPayment(id, payment)
  }
  class AuthApi {
    +login()
    +register()
    +me()
    +logout()
  }
  class DashboardApi {
    +stats()
    +classStrength()
    +attendanceSummary()
    +examResults(examId)
    +feeCollection()
    +timetable(classId)
    +upcomingEvents(limit)
    +recentAdmissions(limit)
    +recentActivities(limit)
  }
  BaseApi <|-- ResourceApi
  ResourceApi <|-- StudentApi
  ResourceApi <|-- FeeApi
  BaseApi <|-- AuthApi
  BaseApi <|-- DashboardApi
```

---

## 4. Key design decisions

| Topic | Decision |
|---|---|
| Abstract classes | JS has no `abstract` keyword → base constructors throw `if (new.target === BaseRepository)`. |
| `#private` vs subclasses | `#fields` are invisible to subclasses. Truly internal state (e.g. `#searchFields`, `#hasher`) stays `#private`; the model/repository/service each base class must share with its children is exposed through a read-only getter (`get model()`), never a setter. |
| Where aggregation lives | Pipelines in **repositories** (data access); **services** shape/round the numbers; **DashboardService** only composes. |
| Template-method hooks | `BaseService.create()` calls `beforeCreate()` → `repository.create()` → `afterCreate()` (audit log). Subclasses override only the hooks (polymorphism without rewriting CRUD). |
| Routes | `createCrudRouter(controller, { read: 'students:read', write: 'students:write', schemas })` builds the 5 standard routes; resource-specific routes (e.g. `POST /fees/:id/payments`) are added on the returned router. |
| Auth | JWT signed with `JWT_SECRET`, sent as **httpOnly, SameSite=Lax cookie**; `Authorization: Bearer` also accepted (Postman, tests). `POST /auth/register` is admin-only after the first user exists. |
| RBAC | `config/roles.js` permission matrix. **admin**: `*`. **teacher**: read students/classes/subjects/teachers/timetable/events/notices/dashboard; write attendance/exams/results. **accountant**: read/write fees, read students, dashboard fee-collection only. |
| Grades | `utils/grade.js`: A ≥ 80, B ≥ 65, C ≥ 50, D ≥ 40, else Fail. `ResultService` computes it — the client can't send a fake grade. |
| Fee status | Derived in `FeeService` from `paidAmount` vs `amount` (`paid` / `partial` / `pending`), never trusted from input. |
| KPI definitions | `attendanceRate` = (present + late) ÷ all records over the last 30 days (configurable). Pass rate = non-Fail results ÷ all results for the exam. Collection rate = Σ paidAmount ÷ Σ amount. |
| Class names | 42 classes = grades I–X × sections (A–D, plus 2 extra sections). Class-strength chart groups by grade I–X. |
| Library | Sidebar entry exists per the design; no model was specified, so it renders a "coming soon" page. |
| Currency | Default **TND / fr-TN** (e.g. `1 250,000 DT`, 3 decimals). `formatCurrency()` reads `VITE_LOCALE` / `VITE_CURRENCY`, so another currency needs no code change. |
| Tests | Unit tests inject **fake repositories** into services (DI makes mocking modules unnecessary). Integration tests use `mongodb-memory-server` + Supertest. |

---

## 5. Where each OOP concept will appear (for the defense)

| Concept | Exact location |
|---|---|
| **Abstraction** | `core/BaseRepository.js`, `core/BaseService.js`, `core/BaseController.js` (cannot be instantiated; define the contract). Client: `api/BaseApi.js`. |
| **Inheritance** | `repositories/*Repository.js extends BaseRepository`; `services/*Service.js extends BaseService`; `controllers/*Controller.js extends BaseController`; `errors/NotFoundError.js extends AppError extends Error`; client `StudentApi extends ResourceApi extends BaseApi`. |
| **Encapsulation** | `#model`, `#searchFields` in `BaseRepository`; `#hasher`, `#tokens` in `AuthService`; `#registry` in `config/container.js`; `#http` in `BaseApi`. |
| **Polymorphism** | `StudentService#beforeCreate`, `FeeService#beforeCreate/beforeUpdate`, `ResultService#beforeCreate` override `BaseService` hooks; `StudentController#buildQuery` overrides `BaseController#buildQuery`; `errorHandler` treats every `AppError` subclass uniformly through `err.statusCode`. |
| **Composition** | `services/DashboardService.js` holds 9 services; `AuthService` holds `PasswordHasher` + `TokenService`. |
| **Dependency injection** | `config/container.js` (constructor injection everywhere). |

### SOLID map

| Principle | Where |
|---|---|
| **S**ingle responsibility | Route (HTTP wiring) / Controller (HTTP ↔ domain) / Service (rules) / Repository (queries) / Model (schema). |
| **O**pen/closed | New resource = new subclasses + one line in `resources.routes.js`; base classes are not edited. |
| **L**iskov substitution | Any `*Repository` can be passed where `BaseRepository` is expected (unit tests pass a fake one). |
| **I**nterface segregation | `DashboardApi` extends `BaseApi`, not `ResourceApi`, because it has no CRUD. |
| **D**ependency inversion | Services depend on an injected repository, not on Mongoose models. |

---

## 6. Module plan (one confirmation per module)

| # | Module | Content |
|---|---|---|
| 0 | **Architecture** | this document |
| 1 | Server foundation | `package.json`, env, Database, errors, `ApiResponse`, base classes, middleware, `app.js`, `server.js` |
| 2 | Models | 13 Mongoose schemas with indexes, timestamps, virtuals |
| 3 | Resource modules | repositories, services, controllers, Joi validators, routes, RBAC, auth, DI container |
| 4 | Dashboard | aggregation pipelines, `DashboardService`, `DashboardController`, routes |
| 5 | Seed script | faker data sized to match the design |
| 6 | Backend tests | Jest unit (services) + Supertest integration (dashboard, auth) |
| 7 | Client foundation | Vite, Tailwind theme, API classes, AuthContext, React Query, layout, login, protected routes |
| 8 | Dashboard UI | reusable components + the 9 dashboard cards with skeleton/empty/error states |
| 9 | Resource pages | Students, Teachers, Classes, … with `DataTable`, forms, pagination, search |
| 10 | Delivery | README (install, env, API table, UML), `OOP_CONCEPTS.md`, Docker Compose, ESLint/Prettier |
