import { FilterQuery, HydratedDocument, SortOrder } from 'mongoose';
import { EmployeeStatus, IEmployee } from '../models';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { DepartmentRepository } from '../repositories/DepartmentRepository';
import { PaginatedResult } from '../repositories/BaseRepository';
import { NotificationService } from './NotificationService';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import { QueryParser } from '../utils/query';

export interface EmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  department: string;
  position: string;
  joinDate: Date | string;
  salary: number;
  status?: EmployeeStatus;
  avatar?: string;
}

export interface EmployeeListQuery {
  page?: number;
  limit?: number;
  search?: string;
  department?: string;
  status?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export type EmployeeCleanup = (employeeId: string) => Promise<unknown>;

const SORTABLE = ['firstName', 'lastName', 'joinDate', 'salary', 'department', 'position', 'status', 'createdAt'];

export class EmployeeService {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly departments: DepartmentRepository,
    private readonly notifications: NotificationService,
    private readonly cleanups: EmployeeCleanup[] = [],
  ) {}

  static buildSearchFilter(search?: string): FilterQuery<IEmployee> {
    if (!search) return {};
    const tokens = search.split(/\s+/).filter(Boolean).slice(0, 5);
    return {
      $and: tokens.map((token) => {
        const rx = new RegExp(QueryParser.escapeRegex(token), 'i');
        return { $or: [{ firstName: rx }, { lastName: rx }, { email: rx }, { position: rx }, { department: rx }] };
      }),
    };
  }

  async list(query: EmployeeListQuery): Promise<PaginatedResult<HydratedDocument<IEmployee>>> {
    const filter: FilterQuery<IEmployee> = { ...EmployeeService.buildSearchFilter(query.search) };
    if (query.department) filter.department = query.department;
    if (query.status && query.status !== 'all') filter.status = query.status;
    else if (!query.status) filter.status = { $ne: 'Terminated' };
    const sortBy = query.sortBy && SORTABLE.includes(query.sortBy) ? query.sortBy : 'joinDate';
    const order: SortOrder = query.sortOrder === 'asc' ? 1 : -1;
    return this.employees.findAll({
      filter,
      page: query.page,
      limit: query.limit,
      sort: { [sortBy]: order, _id: 1 },
    });
  }

  async search(term: string, limit = 8): Promise<HydratedDocument<IEmployee>[]> {
    if (!term.trim()) return [];
    return this.employees.find(EmployeeService.buildSearchFilter(term), { limit, sort: { firstName: 1 } });
  }

  async getById(id: string): Promise<HydratedDocument<IEmployee>> {
    const employee = await this.employees.findById(id);
    if (!employee) throw new NotFoundError('Employee');
    return employee;
  }

  async create(input: EmployeeInput): Promise<HydratedDocument<IEmployee>> {
    await this.assertEmailAvailable(input.email);
    await this.assertDepartmentExists(input.department);
    const employee = await this.employees.create({
      ...input,
      joinDate: new Date(input.joinDate),
      status: input.status ?? 'Active',
    });
    await this.notifications.notify({
      type: 'employee.created',
      title: 'New employee added',
      message: `${employee.firstName} ${employee.lastName} joined ${employee.department} as ${employee.position}.`,
      level: 'success',
      audience: ['Admin', 'HR'],
      link: `/employees/${employee.id}`,
    });
    return employee;
  }

  async update(id: string, input: Partial<EmployeeInput>): Promise<HydratedDocument<IEmployee>> {
    const current = await this.getById(id);
    if (input.email && input.email.toLowerCase() !== current.email) {
      await this.assertEmailAvailable(input.email);
    }
    if (input.department && input.department !== current.department) {
      await this.assertDepartmentExists(input.department);
    }
    const update: Partial<IEmployee> = { ...input } as Partial<IEmployee>;
    if (input.joinDate) update.joinDate = new Date(input.joinDate);
    if (input.status === 'Terminated' && current.status !== 'Terminated') update.exitDate = new Date();
    if (input.status && input.status !== 'Terminated' && current.status === 'Terminated') update.exitDate = null;

    const updated = await this.employees.update(id, { $set: update });
    if (!updated) throw new NotFoundError('Employee');
    return updated;
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.employees.delete(id);
    if (!deleted) throw new NotFoundError('Employee');
    await Promise.all(this.cleanups.map((cleanup) => cleanup(id)));
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    if (await this.employees.findByEmail(email)) {
      throw new ConflictError('An employee with this email already exists');
    }
  }

  private async assertDepartmentExists(name: string): Promise<void> {
    if (!(await this.departments.findByName(name))) {
      throw new ValidationError(`Department "${name}" does not exist`);
    }
  }
}
