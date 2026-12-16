/** Date helpers. All "day" values are normalised to 00:00 UTC so they compare reliably. */
export class DateUtils {
  static startOfDay(date: Date | string = new Date()): Date {
    const d = new Date(date);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  static endOfDay(date: Date | string = new Date()): Date {
    const d = DateUtils.startOfDay(date);
    return new Date(d.getTime() + 24 * 60 * 60 * 1000 - 1);
  }

  static addDays(date: Date, days: number): Date {
    return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
  }

  static addMonths(date: Date, months: number): Date {
    const d = new Date(date);
    d.setUTCMonth(d.getUTCMonth() + months);
    return d;
  }

  static startOfMonth(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  }

  static endOfMonth(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - 1);
  }

  /** "2026-12" */
  static monthKey(date: Date): string {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  /** Parses "2026-12" into the first day of that month (UTC). */
  static parseMonthKey(key: string): Date {
    const [y, m] = key.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1));
  }

  static monthLabel(date: Date): string {
    return date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  }

  static isWeekend(date: Date): boolean {
    const day = date.getUTCDay();
    return day === 0 || day === 6;
  }

  /** Inclusive count of working days (Mon-Fri) between two dates. */
  static workingDaysBetween(start: Date, end: Date): number {
    let count = 0;
    for (let d = DateUtils.startOfDay(start); d <= end; d = DateUtils.addDays(d, 1)) {
      if (!DateUtils.isWeekend(d)) count += 1;
    }
    return count;
  }

  static previousWorkingDay(date: Date): Date {
    let d = DateUtils.addDays(DateUtils.startOfDay(date), -1);
    while (DateUtils.isWeekend(d)) d = DateUtils.addDays(d, -1);
    return d;
  }
}

export type Period = 'week' | 'month' | 'quarter' | 'year';

export class PeriodUtils {
  static readonly periods: Period[] = ['week', 'month', 'quarter', 'year'];

  static start(period: Period, now: Date = new Date()): Date {
    const today = DateUtils.startOfDay(now);
    switch (period) {
      case 'week':
        return DateUtils.addDays(today, -7);
      case 'quarter':
        return DateUtils.addMonths(today, -3);
      case 'year':
        return DateUtils.addMonths(today, -12);
      case 'month':
      default:
        return DateUtils.addMonths(today, -1);
    }
  }

  static percentChange(current: number, previous: number): number {
    if (previous === 0) return current === 0 ? 0 : 100;
    return Math.round(((current - previous) / previous) * 1000) / 10;
  }
}
