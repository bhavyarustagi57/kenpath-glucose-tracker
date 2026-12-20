import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { DEMO_EMAIL, DEMO_NAME, DEMO_PASSWORD } from '../src/constants.js';
import { pool } from '../src/db.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(await fs.readFile(path.join(here, 'schema.sql'), 'utf8'));
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const demo = await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [DEMO_NAME, DEMO_EMAIL, passwordHash],
    );
    const userId = demo.rows[0].id;

    // Upgrade an earlier version of this take-home in place.
    await client.query('ALTER TABLE readings ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
    await client.query('ALTER TABLE readings ADD COLUMN IF NOT EXISTS reading_date DATE');
    await client.query('ALTER TABLE readings ADD COLUMN IF NOT EXISTS slot TEXT');
    await client.query(
      `UPDATE readings SET
         user_id = COALESCE(user_id, $1),
         reading_date = COALESCE(reading_date, measured_at::date),
         slot = COALESCE(slot, CASE
           WHEN EXTRACT(HOUR FROM measured_at) < 9 THEN 'Morning (fasting)'
           WHEN EXTRACT(HOUR FROM measured_at) < 12 THEN 'After breakfast'
           WHEN EXTRACT(HOUR FROM measured_at) < 16 THEN 'After lunch'
           ELSE 'After dinner' END)
       WHERE user_id IS NULL OR reading_date IS NULL OR slot IS NULL`,
      [userId],
    );
    await client.query('ALTER TABLE readings ALTER COLUMN user_id SET NOT NULL');
    await client.query('ALTER TABLE readings ALTER COLUMN reading_date SET NOT NULL');
    await client.query('ALTER TABLE readings ALTER COLUMN slot SET NOT NULL');
    await client.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'readings_slot_check') THEN
        ALTER TABLE readings ADD CONSTRAINT readings_slot_check CHECK (slot IN ('Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'));
      END IF;
    END $$`);
    await client.query('CREATE UNIQUE INDEX IF NOT EXISTS readings_user_day_slot_unique ON readings (user_id, reading_date, slot)');
    await client.query('CREATE INDEX IF NOT EXISTS readings_user_date_idx ON readings (user_id, reading_date DESC)');
    await client.query('COMMIT');
    console.log('Database ready.');
    console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error('Migration failed:', error.message);
  process.exitCode = 1;
});
