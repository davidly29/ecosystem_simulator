import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { env, hasDb } from '../env';
import { logger } from '../lib/logger';

/**
 * Apply forward-only migrations (§2.7). Uses the drizzle-orm migrator directly
 * (reads ./drizzle/meta/_journal.json + the reviewed .sql files), so it does not
 * depend on a drizzle-kit version match. Run: npm run db:migrate --workspace server
 */
async function main(): Promise<void> {
  if (!hasDb) throw new Error('db:migrate requires DATABASE_URL');
  const sql = postgres(env.DATABASE_URL!, { max: 1 });
  const db = drizzle(sql);
  await migrate(db, { migrationsFolder: './drizzle' });
  await sql.end();
  logger.info('migrations applied');
}

main().catch((err) => {
  logger.error({ err }, 'migration failed');
  process.exit(1);
});
