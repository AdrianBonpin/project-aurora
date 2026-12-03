import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { config } from '../config.ts';
import * as schema from './schema.ts';

// Postgres works out "now" and "today" in the session time zone. Use the same zone as
// Node, so the database and isFuture() in utils.ts always agree on what is in the past.
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  options: `-c TimeZone=${timeZone}`,
});

export const db = drizzle({ client: pool, schema });
