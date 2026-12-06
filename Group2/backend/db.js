import dotenv from 'dotenv';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true });
// Preserve the database's local wall-clock values in the datetime-local editor.
pg.types.setTypeParser(1114, value => value.replace(' ', 'T'));
pg.types.setTypeParser(1082, value => value);
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
pool.on('error', err => console.error('Idle PostgreSQL connection:', err.message));

export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export function id(value) {
  if (!/^[1-9]\d*$/.test(String(value)) || Number(value) > 2147483647) fail(400, 'Enter a valid ID.');
  return Number(value);
}
