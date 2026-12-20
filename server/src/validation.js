import { DEFAULT_LIMIT, MAX_LIMIT, NOTE_MAX_LENGTH, SLOTS, VALUE_MAX, VALUE_MIN } from './constants.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateReadingInput(input) {
  const body = input && typeof input === 'object' ? input : {};
  const errors = {};
  const value = parseValue(body.value, errors);
  const date = body.date;
  const slot = body.slot;

  if (!isValidDateString(date)) errors.date = 'Choose a valid calendar date.';
  if (!SLOTS.includes(slot)) errors.slot = 'Choose one of the four meal slots.';

  let note = null;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string') {
      errors.note = 'Note must be text.';
    } else {
      note = body.note.trim() || null;
      if (note && note.length > NOTE_MAX_LENGTH) errors.note = `Note must be ${NOTE_MAX_LENGTH} characters or fewer.`;
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { value, date, slot, note } };
}

export function validateReportDate(raw) {
  const date = raw;
  if (!isValidDateString(date)) return { ok: false, errors: { date: 'Choose a valid report date.' } };
  return { ok: true, value: { date } };
}

export function validateListQuery(query) {
  const raw = query?.limit;
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: { limit: DEFAULT_LIMIT } };
  const limit = Number(String(raw).trim());
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    return { ok: false, errors: { limit: `limit must be a whole number between 1 and ${MAX_LIMIT}.` } };
  }
  return { ok: true, value: { limit } };
}

export function validateSignupInput(input) {
  const body = input && typeof input === 'object' ? input : {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const errors = {};
  if (!name || name.length > 100) errors.name = 'Enter a name up to 100 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) errors.email = 'Enter a valid email address.';
  if (password.length < 8 || password.length > 128) errors.password = 'Password must be 8 to 128 characters.';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { name, email, password } };
}

export function validateLoginInput(input) {
  const body = input && typeof input === 'object' ? input : {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
    return { ok: false, errors: { credentials: 'Enter your email and password.' } };
  }
  return { ok: true, value: { email, password } };
}

function parseValue(raw, errors) {
  if (raw === undefined || raw === null || raw === '') {
    errors.value = 'Please enter a glucose value.';
    return null;
  }
  const parsed = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    errors.value = 'Glucose value must be a whole number.';
    return null;
  }
  if (parsed < VALUE_MIN || parsed > VALUE_MAX) {
    errors.value = `Value must be between ${VALUE_MIN} and ${VALUE_MAX} mg/dL.`;
    return null;
  }
  return parsed;
}
