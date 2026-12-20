import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';
import { DEMO_EMAIL, DEMO_NAME, DEMO_PASSWORD, SLOT_UTC_TIME } from '../src/constants.js';

const samples = [
  [13, 'Morning (fasting)', 96, 'Fasting'], [13, 'After dinner', 152, 'After dinner, rice and dal'],
  [12, 'Morning (fasting)', 104, 'Fasting'], [12, 'After dinner', 188, 'Late dinner'],
  [11, 'Morning (fasting)', 88, 'Fasting'], [11, 'After lunch', 141, 'After lunch'],
  [10, 'Morning (fasting)', 92, 'Fasting'], [10, 'After dinner', 61, 'Long gap between meals'],
  [9, 'Morning (fasting)', 99, 'Fasting'], [9, 'After dinner', 134, null],
  [8, 'Morning (fasting)', 87, 'Fasting'], [8, 'After dinner', 171, 'After dinner'],
  [7, 'Morning (fasting)', 93, 'Fasting'], [7, 'After lunch', 118, 'Post-lunch walk'],
  [6, 'Morning (fasting)', 101, 'Fasting'], [6, 'After dinner', 147, null],
  [5, 'Morning (fasting)', 90, 'Fasting'], [5, 'After dinner', 163, 'After dinner'],
  [4, 'Morning (fasting)', 84, 'Fasting'], [4, 'After lunch', 126, null],
  [3, 'Morning (fasting)', 97, 'Fasting'], [3, 'After dinner', 208, 'Large dinner'],
  [2, 'Morning (fasting)', 91, 'Fasting'], [2, 'After dinner', 138, null],
  [1, 'Morning (fasting)', 86, 'Fasting'], [1, 'After dinner', 155, 'After dinner'],
  [0, 'Morning (fasting)', 94, 'Fasting'],
  [25, 'Morning (fasting)', 101, 'Fasting'],
  [32, 'After lunch', 146, 'After lunch'],
  [40, 'After dinner', 168, 'After dinner'],
];

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`, [DEMO_NAME, DEMO_EMAIL, passwordHash],
    );
    const userId = rows[0].id;
    await client.query('DELETE FROM readings WHERE user_id = $1', [userId]);
    const today = new Date();
    const values = [];
    const placeholders = samples.map(([daysAgo, slot, value, note], index) => {
      const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - daysAgo)).toISOString().slice(0, 10);
      const time = SLOT_UTC_TIME.get(slot);
      const measuredAt = `${date}T${time}:00.000Z`;
      const offset = index * 6;
      values.push(userId, date, slot, value, measuredAt, note);
      return `($${offset + 1}, $${offset + 2}::date, $${offset + 3}, $${offset + 4}, $${offset + 5}::timestamptz, $${offset + 6})`;
    });
    await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value_mgdl, measured_at, note)
       VALUES ${placeholders.join(', ')}`,
      values,
    );
    await client.query('COMMIT');
    console.log(`Seeded ${samples.length} demo readings for ${DEMO_EMAIL}.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
});
