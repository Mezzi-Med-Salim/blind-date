import { HydratedDocument, UpdateQuery } from 'mongoose';
import { BaseRepository } from './BaseRepository';
import { DEFAULT_COMPANY, DEFAULT_LEAVE_TYPES, ISettings, SettingsModel } from '../models';

export class SettingsRepository extends BaseRepository<ISettings> {
  constructor() {
    super(SettingsModel);
  }

  async getOrCreate(): Promise<HydratedDocument<ISettings>> {
    const existing = await this.model.findOne({ key: 'global' }).exec();
    if (existing) return existing;
    return this.create({ key: 'global', company: DEFAULT_COMPANY, leaveTypes: DEFAULT_LEAVE_TYPES });
  }

  async updateGlobal(data: UpdateQuery<ISettings>): Promise<HydratedDocument<ISettings>> {
    await this.getOrCreate();
    const doc = await this.model.findOneAndUpdate({ key: 'global' }, data, { new: true, runValidators: true }).exec();
    return doc as HydratedDocument<ISettings>;
  }
}
