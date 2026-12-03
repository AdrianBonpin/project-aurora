// Small helper functions used by the route files.

// An error that carries an HTTP status code. The error handler in index.ts sends it to the browser.
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const httpError = (status: number, message: string) => new HttpError(status, message);

export const isEmail = (s: unknown): s is string => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// "12" -> 12. Anything that is not a positive whole number -> 404 (no such record).
export function toId(value: unknown, what = 'Record') {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw httpError(404, `${what} not found`);
  return n;
}

// "2026-11-20" -> true (and the date must really exist)
export function isDate(s: unknown): s is string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof s === 'string' ? s : '');
  if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

// "9:00", "09:00" or "09:00:00" -> "09:00:00" (or null if invalid)
export function normTime(s: unknown) {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(typeof s === 'string' ? s : '');
  if (!m) return null;
  const h = +m[1];
  const mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, '0')}:${m[2]}:00`;
}

export const toMinutes = (t: string) => {
  const [h, m] = t.split(':');
  return +h * 60 + +m;
};

export const toTime = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`;

// Is this date + time still in the future?
export const isFuture = (date: string, time: string) => new Date(`${date}T${time}`) > new Date();
