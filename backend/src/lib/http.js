// Small helpers shared by the route files.

/** Wrap an async route so rejected promises reach the error handler. */
export const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const fail = (status, message) => { throw new HttpError(status, message); };

export function str(v, { max = 200, required = false, field = 'Field' } = {}) {
  const s = typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
  if (required && !s) fail(400, `${field} is required.`);
  if (s.length > max) fail(400, `${field} must be ${max} characters or fewer.`);
  return s;
}

export function num(v, { min = -Infinity, max = Infinity, field = 'Value' } = {}) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) fail(400, `${field} must be a number between ${min} and ${max}.`);
  return n;
}

export function startOfDay(d = new Date(), offsetDays = 0) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() + offsetDays);
  return x;
}
