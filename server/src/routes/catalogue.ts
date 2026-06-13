import type { FastifyInstance } from 'fastify';
import { WILDLIFE, PLANTS, SUBSTRATES, FEATURES, CATALOGUE_VERSION } from '@ecotank/shared';

/**
 * GET /api/catalogue (§2.5): the versioned reference catalogue. The client bundles
 * it too, but this endpoint lets the backend be the source of truth and benefits
 * from long-lived HTTP/edge caching (it changes only on deploy).
 */
export async function catalogueRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/catalogue', async (_req, reply) => {
    reply.header('Cache-Control', 'public, max-age=86400, immutable');
    reply.header('ETag', `"catalogue-${CATALOGUE_VERSION}"`);
    return reply.send({
      version: CATALOGUE_VERSION,
      wildlife: WILDLIFE,
      plants: PLANTS,
      substrates: SUBSTRATES,
      features: FEATURES,
    });
  });
}
