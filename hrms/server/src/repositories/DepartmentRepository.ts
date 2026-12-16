import { HydratedDocument } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { DepartmentModel, IDepartment } from '../models';

export class DepartmentRepository extends BaseRepository<IDepartment> {
  constructor() {
    super(DepartmentModel);
  }

  async findByName(name: string): Promise<HydratedDocument<IDepartment> | null> {
    return this.model.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).exec();
  }
}
