import type { FastifyInstance } from 'fastify';
import { RumEventSchema } from '@ecotank/shared';
import { logger } from '../lib/logger';

/**
 * POST /api/rum (§3.1): real-user Core Web Vitals from the `web-vitals` library.
 * Unauthenticated (fire-and-forget beacon), validated, and logged structured for
 * the observability stack. No PII — just metric, value, route.
 */
export async function rumRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/rum', async (req, reply) => {
    const parsed = RumEventSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(204).send();
    logger.info({ rum: parsed.data }, 'rum');
    return reply.code(204).send();
  });
}
