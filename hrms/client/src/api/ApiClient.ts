import axios, { AxiosError, AxiosInstance } from 'axios';
import type { Paginated, PageMeta } from '@/types';

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PageMeta;
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

/** Persists the JWT in localStorage. */
export class TokenStorage {
  private static readonly KEY = 'hrms.token';

  static get(): string | null {
    return localStorage.getItem(TokenStorage.KEY);
  }

  static set(token: string): void {
    localStorage.setItem(TokenStorage.KEY, token);
  }

  static clear(): void {
    localStorage.removeItem(TokenStorage.KEY);
  }
}

/** Singleton Axios wrapper: attaches the JWT, unwraps the API envelope and reports 401s. */
export class ApiClient {
  private static instance: ApiClient | null = null;
  private readonly http: AxiosInstance;
  private unauthorizedHandler: (() => void) | null = null;

  private constructor(baseURL: string) {
    this.http = axios.create({ baseURL, timeout: 20000 });

    this.http.interceptors.request.use((config) => {
      const token = TokenStorage.get();
      if (token) config.headers.Authorization = `Bearer ${token}`;
      return config;
    });

    this.http.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        const isLogin = error.config?.url?.includes('/auth/login');
        if (error.response?.status === 401 && !isLogin) {
          TokenStorage.clear();
          this.unauthorizedHandler?.();
        }
        return Promise.reject(error);
      },
    );
  }

  static getInstance(): ApiClient {
    if (!ApiClient.instance) {
      ApiClient.instance = new ApiClient(import.meta.env.VITE_API_URL || '/api');
    }
    return ApiClient.instance;
  }

  onUnauthorized(handler: () => void): void {
    this.unauthorizedHandler = handler;
  }

  private static clean(params?: QueryParams): QueryParams | undefined {
    if (!params) return undefined;
    return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  }

  async get<T>(url: string, params?: QueryParams): Promise<T> {
    const res = await this.http.get<Envelope<T>>(url, { params: ApiClient.clean(params) });
    return res.data.data;
  }

  async getPaginated<T>(url: string, params?: QueryParams): Promise<Paginated<T>> {
    const res = await this.http.get<Envelope<T[]>>(url, { params: ApiClient.clean(params) });
    return { data: res.data.data, meta: res.data.meta ?? { total: res.data.data.length, page: 1, limit: res.data.data.length, totalPages: 1 } };
  }

  async post<T>(url: string, body?: unknown): Promise<T> {
    const res = await this.http.post<Envelope<T>>(url, body);
    return res.data.data;
  }

  async put<T>(url: string, body?: unknown): Promise<T> {
    const res = await this.http.put<Envelope<T>>(url, body);
    return res.data.data;
  }

  async patch<T>(url: string, body?: unknown): Promise<T> {
    const res = await this.http.patch<Envelope<T>>(url, body);
    return res.data.data;
  }

  async delete(url: string): Promise<void> {
    await this.http.delete(url);
  }
}
