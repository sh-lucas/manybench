export function httpError(status: number, message: string): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = status;
  return err;
}

export function parseId(raw: unknown): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) return null;
  return n;
}

export function queryString(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') return raw;
  return fallback;
}

export function parseLimit(raw: unknown, fallback: number, max: number): number {
  if (typeof raw !== 'string' || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, n));
}

export function parseOffset(raw: unknown, fallback = 0): number {
  if (typeof raw !== 'string' || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, n);
}

export function parseInteger(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isInteger(raw) ? raw : null;
  }
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
    const n = Number(raw);
    return Number.isSafeInteger(n) ? n : null;
  }
  return null;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatMysqlUtc(date: Date): string {
  return date.toISOString().slice(0, 23).replace('T', ' ');
}

export function normalizeTimestamp(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? '');
}
