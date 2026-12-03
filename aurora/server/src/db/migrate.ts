// Applies every migration in ./drizzle that the database has not seen yet.
//   npm run db:migrate
// Safe to run on every deploy: migrations that already ran are skipped.
import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { config } from '../config.ts';
import { db, pool } from './index.ts';

if (!config.databaseUrl) {
  console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

try {
  await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, '../../drizzle') });
  console.log('Database is up to date.');
} catch (err) {
  console.error('\nMigration failed:', (err as Error).message);
  console.error('Is PostgreSQL running, and is DATABASE_URL in server/.env correct?');
  process.exitCode = 1;
} finally {
  await pool.end();
}
