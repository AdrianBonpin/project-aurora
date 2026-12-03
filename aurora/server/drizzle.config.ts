// drizzle-kit settings.
//   npm run db:generate  -> after editing src/db/schema.ts, writes a new SQL migration into ./drizzle
//   npm run db:studio    -> browse the database in the browser
import { defineConfig } from 'drizzle-kit';
import { config } from './src/config.ts';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: config.databaseUrl },
});
