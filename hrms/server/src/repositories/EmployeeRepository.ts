import { FilterQuery, HydratedDocument } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { EmployeeModel, IEmployee } from '../models';

export interface DepartmentCount {
  department: string;
  count: number;
}

export class EmployeeRepository extends BaseRepository<IEmployee> {
  /** Employees that are part of the current headcount. */
  static readonly ACTIVE_FILTER: FilterQuery<IEmployee> = { status: { $ne: 'Terminated' } };

  constructor() {
    super(EmployeeModel);
  }

  async findByEmail(email: string): Promise<HydratedDocument<IEmployee> | null> {
    return this.model.findOne({ email: email.toLowerCase() }).exec();
  }

  async findActive(): Promise<HydratedDocument<IEmployee>[]> {
    return this.model.find(EmployeeRepository.ACTIVE_FILTER).sort({ firstName: 1, lastName: 1 }).exec();
  }

  async countActive(): Promise<number> {
    return this.model.countDocuments(EmployeeRepository.ACTIVE_FILTER).exec();
  }

  /** Headcount at a point in time, derived from join and exit dates. */
  async countActiveAt(date: Date): Promise<number> {
    return this.model
      .countDocuments({
        joinDate: { $lte: date },
        $or: [{ exitDate: null }, { exitDate: { $exists: false } }, { exitDate: { $gt: date } }],
      })
      .exec();
  }

  async countByDepartment(): Promise<DepartmentCount[]> {
    const rows = await this.model.aggregate<{ _id: string; count: number }>([
      { $match: EmployeeRepository.ACTIVE_FILTER },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    return rows.map((r) => ({ department: r._id, count: r.count }));
  }

  async findRecent(limit: number): Promise<HydratedDocument<IEmployee>[]> {
    return this.model.find(EmployeeRepository.ACTIVE_FILTER).sort({ joinDate: -1 }).limit(limit).exec();
  }

  async countExitsBetween(start: Date, end: Date): Promise<number> {
    return this.model.countDocuments({ exitDate: { $gte: start, $lte: end } }).exec();
  }

  async countJoinsBetween(start: Date, end: Date): Promise<number> {
    return this.model.countDocuments({ joinDate: { $gte: start, $lte: end } }).exec();
  }

  async renameDepartment(oldName: string, newName: string): Promise<number> {
    return this.updateMany({ department: oldName }, { $set: { department: newName } });
  }

  async countInDepartment(name: string): Promise<number> {
    return this.model.countDocuments({ department: name, ...EmployeeRepository.ACTIVE_FILTER }).exec();
  }
}
