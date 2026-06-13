import { defineConfig } from 'drizzle-kit';

/** Drizzle migrations are plain reviewable SQL, forward-only (§2.7). */
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
  verbose: true,
  strict: true,
});
