import 'dotenv/config';

import { createApp } from './app.js';
import { pool } from './db.js';

const port = Number(process.env.PORT ?? 4000);

const app = createApp();
const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

// Close the listener and the pool on shutdown so restarts do not leave
// connections open.
async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
