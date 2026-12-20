import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';

process.env.USE_IN_MEMORY_DB = 'true';
process.env.SESSION_SECRET = 'api-test-secret';
const { pool } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
let server;
let baseUrl;

before(async () => {
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  const hash = await bcrypt.hash('StrongPass123', 4);
  const users = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES
       ('Demo Patient', 'demo@kenpath.dev', $1),
       ('Other Patient', 'other@example.test', $1)
     RETURNING id, email`, [hash],
  );
  const demoId = users.rows.find((user) => user.email === 'demo@kenpath.dev').id;
  const otherId = users.rows.find((user) => user.email === 'other@example.test').id;
  await pool.query(
    `INSERT INTO readings (user_id, reading_date, slot, value_mgdl, measured_at, note) VALUES
       ($1, '2026-12-20', 'Morning (fasting)', 100, '2026-12-20T07:00:00Z', 'today'),
       ($1, '2026-12-18', 'After dinner', 150, '2026-12-18T20:00:00Z', 'this month'),
       ($1, '2026-11-15', 'After lunch', 120, '2026-11-15T13:00:00Z', 'previous month'),
       ($2, '2026-12-20', 'Morning (fasting)', 600, '2026-12-20T07:00:00Z', 'private')`,
    [demoId, otherId],
  );
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

async function signIn(email) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'StrongPass123' }),
  });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}

async function addReading(cookie, date, slot, value) {
  return fetch(`${baseUrl}/api/readings`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, slot, value, note: 'test' }),
  });
}

test('API requires a session, isolates owners, reports date ranges, and enforces slot limits', async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/readings`);
  assert.equal(unauthenticated.status, 401);

  const demoCookie = await signIn('demo@kenpath.dev');
  const otherCookie = await signIn('other@example.test');
  const demoList = await fetch(`${baseUrl}/api/readings`, { headers: { Cookie: demoCookie } }).then((response) => response.json());
  const otherList = await fetch(`${baseUrl}/api/readings`, { headers: { Cookie: otherCookie } }).then((response) => response.json());
  assert.equal(demoList.readings.length, 3);
  assert.equal(otherList.readings.length, 1);
  assert.equal(demoList.readings.some((reading) => reading.note === 'private'), false);

  const report = await fetch(`${baseUrl}/api/readings/reports?date=2026-12-20`, { headers: { Cookie: demoCookie } }).then((response) => response.json());
  assert.equal(report.daily.count, 1);
  assert.equal(report.daily.average, 100);
  assert.equal(report.monthToDate.count, 2);
  assert.equal(report.previousMonth.count, 1);
  assert.equal(report.previousMonth.average, 120);

  assert.equal((await addReading(demoCookie, '2026-12-21', 'Morning (fasting)', 105)).status, 201);
  const duplicate = await addReading(demoCookie, '2026-12-21', 'Morning (fasting)', 106);
  assert.equal(duplicate.status, 409);
  assert.match((await duplicate.json()).error.message, /already exists/i);
  for (const [slot, value] of [['After breakfast', 125], ['After lunch', 140], ['After dinner', 160]]) {
    assert.equal((await addReading(demoCookie, '2026-12-21', slot, value)).status, 201);
  }
  const fifth = await addReading(demoCookie, '2026-12-21', 'After dinner', 170);
  assert.equal(fifth.status, 409);
  assert.match((await fifth.json()).error.message, /only 4 readings/i);
});
