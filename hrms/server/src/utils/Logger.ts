/* eslint-disable no-console */
export class Logger {
  constructor(private readonly scope: string) {}

  info(message: string, ...meta: unknown[]): void {
    if (process.env.NODE_ENV === 'test') return;
    console.log(`[${new Date().toISOString()}] [${this.scope}] ${message}`, ...meta);
  }

  warn(message: string, ...meta: unknown[]): void {
    if (process.env.NODE_ENV === 'test') return;
    console.warn(`[${new Date().toISOString()}] [${this.scope}] WARN ${message}`, ...meta);
  }

  error(message: string, ...meta: unknown[]): void {
    if (process.env.NODE_ENV === 'test') return;
    console.error(`[${new Date().toISOString()}] [${this.scope}] ERROR ${message}`, ...meta);
  }
}
