import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateListQuery, validateLoginInput, validateReadingInput, validateReportDate, validateSignupInput } from '../src/validation.js';
import { SLOTS } from '../src/constants.js';

const validBody = () => ({ value: 112, date: '2026-12-19', slot: 'After breakfast', note: 'After breakfast' });

describe('validateReadingInput', () => {
  it('accepts a valid date, meal slot, whole value, and note', () => {
    const result = validateReadingInput(validBody());
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, { value: 112, date: '2026-12-19', slot: 'After breakfast', note: 'After breakfast' });
  });
  it('accepts numeric strings and boundary values', () => {
    assert.equal(validateReadingInput({ ...validBody(), value: '40' }).ok, true);
    assert.equal(validateReadingInput({ ...validBody(), value: 600 }).ok, true);
  });
  it('rejects missing, fractional, non-numeric, and out-of-range values', () => {
    for (const value of [undefined, 39, 601, 1.5, 'high', {}]) assert.equal(validateReadingInput({ ...validBody(), value }).ok, false);
  });
  it('rejects impossible dates and unknown meal slots', () => {
    assert.equal(validateReadingInput({ ...validBody(), date: '2026-02-30' }).ok, false);
    assert.equal(validateReadingInput({ ...validBody(), date: 'yesterday' }).ok, false);
    assert.equal(validateReadingInput({ ...validBody(), slot: 'Snack' }).ok, false);
    assert.equal(SLOTS.length, 4);
  });
  it('trims notes and enforces the length limit', () => {
    assert.equal(validateReadingInput({ ...validBody(), note: '  hi  ' }).value.note, 'hi');
    assert.equal(validateReadingInput({ ...validBody(), note: '   ' }).value.note, null);
    assert.equal(validateReadingInput({ ...validBody(), note: 'x'.repeat(501) }).ok, false);
  });
  it('reports invalid fields together without throwing', () => {
    const result = validateReadingInput({ value: 'bad', date: 'bad', slot: 'bad', note: 42 });
    assert.equal(result.ok, false);
    assert.deepEqual(Object.keys(result.errors).sort(), ['date', 'note', 'slot', 'value']);
    assert.equal(validateReadingInput(undefined).ok, false);
  });
});

describe('report and list input validation', () => {
  it('accepts an exact calendar date for reports', () => {
    assert.deepEqual(validateReportDate('2026-12-20'), { ok: true, value: { date: '2026-12-20' } });
    assert.equal(validateReportDate('2026-02-29').ok, false);
  });
  it('defaults to a safe list limit and validates overrides', () => {
    assert.equal(validateListQuery({}).value.limit, 100);
    assert.equal(validateListQuery({ limit: '20' }).value.limit, 20);
    assert.equal(validateListQuery({ limit: '0' }).ok, false);
    assert.equal(validateListQuery({ limit: '501' }).ok, false);
  });
});

describe('account input validation', () => {
  it('normalizes signup email and trims a name', () => {
    const result = validateSignupInput({ name: '  Demo User  ', email: ' DEMO@example.com ', password: 'long-password' });
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, { name: 'Demo User', email: 'demo@example.com', password: 'long-password' });
  });
  it('rejects weak passwords and invalid emails', () => {
    assert.equal(validateSignupInput({ name: 'User', email: 'bad', password: 'short' }).ok, false);
  });
  it('normalizes login email and requires both credentials', () => {
    assert.equal(validateLoginInput({ email: ' DEMO@example.com ', password: 'secret123' }).value.email, 'demo@example.com');
    assert.equal(validateLoginInput({ email: 'demo@example.com' }).ok, false);
  });
});
