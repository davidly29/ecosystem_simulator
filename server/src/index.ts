import 'dotenv/config';
import { buildApp } from './app';
import { env, hasDb, hasAi } from './env';
import { closeDb } from './db/client';
import { logger } from './lib/logger';

/** Server bootstrap (§2.1). */
async function main(): Promise<void> {
  const app = await buildApp();

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'shutting down');
    await app.close();
    await closeDb();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: env.PORT, host: env.HOST });
  logger.info(
    { port: env.PORT, db: hasDb ? 'postgres' : 'in-memory', ai: hasAi ? 'on' : 'off' },
    'ecotank server up',
  );
}

main().catch((err) => {
  logger.error({ err }, 'fatal startup error');
  process.exit(1);
});
