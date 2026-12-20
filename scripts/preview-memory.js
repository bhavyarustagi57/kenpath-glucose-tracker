// Disposable in-memory preview. This is not a replacement for PostgreSQL.
process.env.USE_IN_MEMORY_DB = 'true';
process.env.SESSION_SECRET = 'preview-only-session-secret-change-for-production';

const { readFile } = await import('node:fs/promises');
const bcrypt = (await import('bcryptjs')).default;
const { DEMO_EMAIL, DEMO_NAME, DEMO_PASSWORD, SLOT_UTC_TIME } = await import('../server/src/constants.js');
const { pool } = await import('../server/src/db.js');
const { createApp } = await import('../server/src/app.js');

const schema = await readFile(new URL('../server/db/schema.sql', import.meta.url), 'utf8');
await pool.query(schema);
const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 4);
const user = await pool.query(
  'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
  [DEMO_NAME, DEMO_EMAIL, passwordHash],
);
const userId = user.rows[0].id;
const today = new Date();
const dateAgo = (days) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - days)).toISOString().slice(0, 10);
const demoRows = [
  [dateAgo(6), 'Morning (fasting)', 96, 'Fasting'],
  [dateAgo(6), 'After dinner', 152, 'After dinner'],
  [dateAgo(5), 'Morning (fasting)', 104, 'Fasting'],
  [dateAgo(4), 'After lunch', 141, 'After lunch'],
  [dateAgo(3), 'Morning (fasting)', 88, 'Fasting'],
  [dateAgo(3), 'After dinner', 174, 'After dinner'],
  [dateAgo(2), 'Morning (fasting)', 99, 'Fasting'],
  [dateAgo(1), 'After breakfast', 126, 'After breakfast'],
  [dateAgo(0), 'Morning (fasting)', 92, 'Fasting'],
];
const previousMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
for (const [day, slot, value, note] of [[5, 'Morning (fasting)', 101, 'Fasting'], [12, 'After lunch', 146, 'After lunch'], [22, 'After dinner', 168, 'After dinner']]) {
  const date = new Date(Date.UTC(previousMonth.getUTCFullYear(), previousMonth.getUTCMonth(), day)).toISOString().slice(0, 10);
  demoRows.push([date, slot, value, note]);
}
for (const [date, slot, value, note] of demoRows) {
  const measuredAt = `${date}T${SLOT_UTC_TIME.get(slot)}:00.000Z`;
  await pool.query(
    'INSERT INTO readings (user_id, reading_date, slot, value_mgdl, measured_at, note) VALUES ($1, $2::date, $3, $4, $5::timestamptz, $6)',
    [userId, date, slot, value, measuredAt, note],
  );
}

const port = Number(process.env.PORT ?? 4000);
const server = createApp().listen(port, () => console.log(`Disposable preview listening on http://localhost:${port}`));
async function shutdown() {
  server.close(async () => { await pool.end(); process.exit(0); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
