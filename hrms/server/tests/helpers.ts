import { Types } from 'mongoose';
import { NotificationService } from '../src/services/NotificationService';
import { AuthUser } from '../src/types/auth';

/** Builds a typed mock of a repository/service where every listed method is a jest.fn(). */
export function mockOf<T>(methods: Partial<Record<keyof T, jest.Mock>>): T & Record<keyof T, jest.Mock> {
  return methods as unknown as T & Record<keyof T, jest.Mock>;
}

/** A minimal stand-in for a hydrated Mongoose document. */
export function fakeDoc<T extends object>(data: T): T & { id: string; _id: Types.ObjectId; toJSON(): T } {
  const _id = new Types.ObjectId();
  return { id: _id.toString(), _id, ...data, toJSON: () => ({ id: _id.toString(), ...data }) };
}

export function mockNotifications() {
  return mockOf<NotificationService>({ notify: jest.fn().mockResolvedValue(undefined) });
}

export const admin: AuthUser = { id: new Types.ObjectId().toString(), role: 'Admin', email: 'admin@hrms.com' };

export function employeeUser(employeeId: string): AuthUser {
  return { id: new Types.ObjectId().toString(), role: 'Employee', email: 'e@hrms.com', employeeId };
}
