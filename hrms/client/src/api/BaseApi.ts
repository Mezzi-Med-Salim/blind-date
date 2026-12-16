import type { Paginated } from '@/types';
import { ApiClient, type QueryParams } from './ApiClient';

/** Generic REST resource client. Module APIs extend it and add their own endpoints. */
export abstract class BaseApi<T, TCreate = Partial<T>, TUpdate = Partial<TCreate>> {
  protected readonly client = ApiClient.getInstance();

  protected constructor(protected readonly resource: string) {}

  protected url(path = ''): string {
    return `/${this.resource}${path}`;
  }

  list(params?: QueryParams): Promise<Paginated<T>> {
    return this.client.getPaginated<T>(this.url(), params);
  }

  getAll(params?: QueryParams): Promise<T[]> {
    return this.client.get<T[]>(this.url(), params);
  }

  getById(id: string): Promise<T> {
    return this.client.get<T>(this.url(`/${id}`));
  }

  create(data: TCreate): Promise<T> {
    return this.client.post<T>(this.url(), data);
  }

  update(id: string, data: TUpdate): Promise<T> {
    return this.client.put<T>(this.url(`/${id}`), data);
  }

  remove(id: string): Promise<void> {
    return this.client.delete(this.url(`/${id}`));
  }
}
