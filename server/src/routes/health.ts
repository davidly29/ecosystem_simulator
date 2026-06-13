import type { FastifyInstance } from 'fastify';
import { pingDb } from '../db/client';
import { hasDb, hasAi } from '../env';

/** Liveness + readiness (§6.2). /health is shallow; /health/deep checks deps. */
export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

  app.get('/health/deep', async (_req, reply) => {
    const db = hasDb ? await pingDb() : 'disabled';
    const ai = hasAi ? 'configured' : 'disabled';
    const ok = db === true || db === 'disabled';
    return reply.code(ok ? 200 : 503).send({ status: ok ? 'ok' : 'degraded', db, ai });
  });
}
