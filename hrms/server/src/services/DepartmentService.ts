import { HydratedDocument } from 'mongoose';
import { IDepartment } from '../models';
import { DepartmentRepository } from '../repositories/DepartmentRepository';
import { EmployeeRepository } from '../repositories/EmployeeRepository';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';

export interface DepartmentInput {
  name: string;
  manager?: string | null;
  description?: string;
}

export interface DepartmentWithCount {
  department: HydratedDocument<IDepartment>;
  employeeCount: number;
}

export class DepartmentService {
  constructor(
    private readonly departments: DepartmentRepository,
    private readonly employees: EmployeeRepository,
  ) {}

  async list(): Promise<Array<Record<string, unknown>>> {
    const [departments, counts] = await Promise.all([
      this.departments.find({}, { sort: { name: 1 }, populate: 'manager' }),
      this.employees.countByDepartment(),
    ]);
    const countMap = new Map(counts.map((c) => [c.department, c.count]));
    return departments.map((d) => ({ ...d.toJSON(), employeeCount: countMap.get(d.name) ?? 0 }));
  }

  async getById(id: string): Promise<HydratedDocument<IDepartment>> {
    const department = await this.departments.findById(id, 'manager');
    if (!department) throw new NotFoundError('Department');
    return department;
  }

  async create(input: DepartmentInput): Promise<HydratedDocument<IDepartment>> {
    if (await this.departments.findByName(input.name)) {
      throw new ConflictError('A department with this name already exists');
    }
    await this.assertManager(input.manager);
    return this.departments.create({ ...input, manager: (input.manager ?? null) as never });
  }

  async update(id: string, input: Partial<DepartmentInput>): Promise<HydratedDocument<IDepartment>> {
    const current = await this.getById(id);
    if (input.name && input.name !== current.name) {
      const clash = await this.departments.findByName(input.name);
      if (clash && clash.id !== id) throw new ConflictError('A department with this name already exists');
    }
    await this.assertManager(input.manager);
    const updated = await this.departments.update(id, { $set: input }, 'manager');
    if (!updated) throw new NotFoundError('Department');
    if (input.name && input.name !== current.name) {
      await this.employees.renameDepartment(current.name, input.name);
    }
    return updated;
  }

  async delete(id: string): Promise<void> {
    const department = await this.getById(id);
    const count = await this.employees.countInDepartment(department.name);
    if (count > 0) {
      throw new ConflictError(`Cannot delete "${department.name}": ${count} employee(s) still assigned`);
    }
    await this.departments.delete(id);
  }

  private async assertManager(managerId?: string | null): Promise<void> {
    if (managerId && !(await this.employees.findById(managerId))) {
      throw new ValidationError('Manager must be an existing employee');
    }
  }
}
