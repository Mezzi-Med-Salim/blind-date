import { HydratedDocument } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { IUser, UserModel } from '../models';

export class UserRepository extends BaseRepository<IUser> {
  constructor() {
    super(UserModel);
  }

  async findByEmail(email: string, withPassword = false): Promise<HydratedDocument<IUser> | null> {
    const query = this.model.findOne({ email: email.toLowerCase() });
    if (withPassword) query.select('+password');
    return query.exec();
  }

  async findByIdWithPassword(id: string): Promise<HydratedDocument<IUser> | null> {
    return this.model.findById(id).select('+password').exec();
  }

  async findByEmployee(employeeId: string): Promise<HydratedDocument<IUser> | null> {
    return this.model.findOne({ employeeRef: employeeId }).exec();
  }
}
