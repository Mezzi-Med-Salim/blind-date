/** Helpers to read typed values from Express query strings. */
export class QueryParser {
  constructor(private readonly query: Record<string, unknown>) {}

  string(key: string): string | undefined {
    const value = this.query[key];
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  number(key: string, fallback?: number): number | undefined {
    const raw = this.string(key);
    if (raw === undefined) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  static escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
