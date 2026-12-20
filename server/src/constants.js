// Shared limits and defaults for glucose readings.
export const VALUE_MIN = 40;
export const VALUE_MAX = 600;
export const NOTE_MAX_LENGTH = 500;
export const MAX_READINGS_PER_DAY = 4;
export const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];
export const SLOT_ORDER = new Map(SLOTS.map((slot, index) => [slot, index]));
export const SLOT_UTC_TIME = new Map([
  ['Morning (fasting)', '07:00'],
  ['After breakfast', '09:00'],
  ['After lunch', '13:00'],
  ['After dinner', '20:00'],
]);
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
export const DEMO_EMAIL = 'demo@kenpath.dev';
export const DEMO_PASSWORD = 'SweetyDemo2026!';
export const DEMO_NAME = 'Demo Patient';
export const DEFAULT_LIMIT = 100;
export const MAX_LIMIT = 500;
