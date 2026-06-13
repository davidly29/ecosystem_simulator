import type { FastifyInstance } from 'fastify';
import { FeedbackRequestSchema } from '@ecotank/shared';
import { requireDevice, deviceIdOf } from '../middleware/authz';
import { getRepo } from '../db/repo';

/**
 * POST /api/feedback (§5.6): 👍/👎 on AI output with a reason + request_hash, so a
 * failing case can be replayed exactly. Scoped to the verified deviceId.
 */
export async function feedbackRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/feedback', { preHandler: requireDevice }, async (req, reply) => {
    const parsed = FeedbackRequestSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid feedback' });
    const { feature, rating, reason, reasonText, requestHash } = parsed.data;
    await getRepo().saveFeedback(deviceIdOf(req), {
      feature,
      rating,
      reason: [reason, reasonText].filter(Boolean).join(': ') || undefined,
      requestHash,
    });
    return reply.code(201).send({ ok: true });
  });
}
