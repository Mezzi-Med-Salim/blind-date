import {
  FilterQuery,
  HydratedDocument,
  Model,
  PopulateOptions,
  SortOrder,
  UpdateQuery,
  isValidObjectId,
} from 'mongoose';

export type Populate = string | PopulateOptions | Array<string | PopulateOptions>;

export interface FindAllOptions<T> {
  filter?: FilterQuery<T>;
  page?: number;
  limit?: number;
  sort?: Record<string, SortOrder>;
  populate?: Populate;
}

export interface FindOptions {
  sort?: Record<string, SortOrder>;
  populate?: Populate;
  limit?: number;
  select?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Generic data-access layer. Concrete repositories extend this class and add
 * entity specific queries, keeping persistence details out of the services.
 */
export abstract class BaseRepository<T> {
  protected constructor(protected readonly model: Model<T>) {}

  async create(data: Partial<T>): Promise<HydratedDocument<T>> {
    const doc = await this.model.create(data as T);
    return doc as HydratedDocument<T>;
  }

  async createMany(items: Partial<T>[]): Promise<number> {
    if (items.length === 0) return 0;
    const result = await this.model.insertMany(items as T[], { ordered: false });
    return result.length;
  }

  async findById(id: string, populate?: Populate): Promise<HydratedDocument<T> | null> {
    if (!isValidObjectId(id)) return null;
    const query = this.model.findById(id);
    if (populate) query.populate(populate as PopulateOptions);
    return query.exec();
  }

  async findOne(filter: FilterQuery<T>, populate?: Populate): Promise<HydratedDocument<T> | null> {
    const query = this.model.findOne(filter);
    if (populate) query.populate(populate as PopulateOptions);
    return query.exec();
  }

  async find(filter: FilterQuery<T> = {}, options: FindOptions = {}): Promise<HydratedDocument<T>[]> {
    const query = this.model.find(filter);
    if (options.sort) query.sort(options.sort);
    if (options.limit) query.limit(options.limit);
    if (options.select) query.select(options.select);
    if (options.populate) query.populate(options.populate as PopulateOptions);
    return query.exec();
  }

  async findAll(options: FindAllOptions<T> = {}): Promise<PaginatedResult<HydratedDocument<T>>> {
    const page = Math.max(1, Math.floor(options.page ?? 1));
    const limit = Math.min(500, Math.max(1, Math.floor(options.limit ?? 10)));
    const filter = options.filter ?? {};

    const query = this.model
      .find(filter)
      .sort(options.sort ?? { createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    if (options.populate) query.populate(options.populate as PopulateOptions);

    const [data, total] = await Promise.all([query.exec(), this.model.countDocuments(filter).exec()]);
    return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  async update(id: string, data: UpdateQuery<T>, populate?: Populate): Promise<HydratedDocument<T> | null> {
    if (!isValidObjectId(id)) return null;
    const query = this.model.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (populate) query.populate(populate as PopulateOptions);
    return query.exec();
  }

  async updateMany(filter: FilterQuery<T>, data: UpdateQuery<T>): Promise<number> {
    const result = await this.model.updateMany(filter, data).exec();
    return result.modifiedCount;
  }

  async delete(id: string): Promise<HydratedDocument<T> | null> {
    if (!isValidObjectId(id)) return null;
    return this.model.findByIdAndDelete(id).exec();
  }

  async deleteMany(filter: FilterQuery<T> = {}): Promise<number> {
    const result = await this.model.deleteMany(filter).exec();
    return result.deletedCount;
  }

  async count(filter: FilterQuery<T> = {}): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }

  async exists(filter: FilterQuery<T>): Promise<boolean> {
    const found = await this.model.exists(filter).exec();
    return found !== null;
  }
}
