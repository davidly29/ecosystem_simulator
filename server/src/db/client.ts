import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env, hasDb } from '../env';
import { logger } from '../lib/logger';
import * as schema from './schema';

/**
 * Postgres client (§2.5). Lazily created; null when DATABASE_URL is unset so the
 * server can run with the in-memory repository for local dev / CI build.
 */
let _db: PostgresJsDatabase<typeof schema> | null = null;
let _sql: ReturnType<typeof postgres> | null = null;

export function getDb(): PostgresJsDatabase<typeof schema> | null {
  if (!hasDb) return null;
  if (_db) return _db;
  _sql = postgres(env.DATABASE_URL!, { max: 5, idle_timeout: 20 });
  _db = drizzle(_sql, { schema });
  logger.info('db: connected');
  return _db;
}

export async function pingDb(): Promise<boolean> {
  if (!_sql) {
    if (!hasDb) return false;
    getDb();
  }
  try {
    await _sql!`select 1`;
    return true;
  } catch (err) {
    logger.error({ err }, 'db: ping failed');
    return false;
  }
}

export async function closeDb(): Promise<void> {
  if (_sql) await _sql.end({ timeout: 5 });
  _sql = null;
  _db = null;
}

export { schema };
