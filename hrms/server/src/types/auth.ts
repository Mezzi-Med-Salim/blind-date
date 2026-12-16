import { Role } from '../models';

export interface AuthUser {
  id: string;
  role: Role;
  email: string;
  employeeId?: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
