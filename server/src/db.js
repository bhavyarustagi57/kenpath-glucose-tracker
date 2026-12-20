import 'dotenv/config';
import pg from 'pg';

let Pool = pg.Pool;
let connectionString = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/glucose_tracker';

// Optional disposable adapter used only by the local preview/integration checks.
// Normal development and deployment always use PostgreSQL through `pg`.
if (process.env.USE_IN_MEMORY_DB === 'true') {
  const { newDb } = await import('pg-mem');
  const memory = newDb({ autoCreateForeignKeyIndices: true });
  memory.public.registerFunction({
    name: 'char_length',
    args: ['text'],
    returns: 'integer',
    implementation: (value) => value.length,
    impure: false,
  });
  ({ Pool } = memory.adapters.createPg());
  connectionString = undefined;
}

export const pool = new Pool(connectionString ? { connectionString, max: 10, idleTimeoutMillis: 30_000 } : undefined);
pool.on('error', (error) => console.error('Unexpected error on idle database client', error));

export function query(text, params) {
  return pool.query(text, params);
}
