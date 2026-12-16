import { HydratedDocument } from 'mongoose';
import { ICompanyInfo, ILeaveTypeConfig, ISettings } from '../models';
import { SettingsRepository } from '../repositories/SettingsRepository';
import { ValidationError } from '../utils/errors';

export class SettingsService {
  constructor(private readonly settings: SettingsRepository) {}

  get(): Promise<HydratedDocument<ISettings>> {
    return this.settings.getOrCreate();
  }

  updateCompany(company: ICompanyInfo): Promise<HydratedDocument<ISettings>> {
    return this.settings.updateGlobal({ $set: { company } });
  }

  updateLeaveTypes(leaveTypes: ILeaveTypeConfig[]): Promise<HydratedDocument<ISettings>> {
    const types = new Set(leaveTypes.map((t) => t.type));
    if (types.size !== leaveTypes.length) throw new ValidationError('Each leave type can only appear once');
    return this.settings.updateGlobal({ $set: { leaveTypes } });
  }
}
