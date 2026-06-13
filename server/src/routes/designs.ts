import type { FastifyInstance } from 'fastify';
import {
  SaveDesignRequestSchema,
  EcosystemConfigSchema,
  type DesignRecord,
} from '@ecotank/shared';
import { z } from 'zod';
import { requireDevice, deviceIdOf } from '../middleware/authz';
import { getRepo } from '../db/repo';

/**
 * /api/designs (§2.5, §3.3 A01). Every route re-derives deviceId from the verified
 * token and filters/authorizes by it; ownership is checked on every :id access.
 * The client cannot specify whose data it reads. Config is re-validated server-side.
 */
const UpdateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  config: EcosystemConfigSchema.optional(),
});

export async function designRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireDevice);

  app.get('/api/designs', async (req) => {
    const designs = await getRepo().listDesigns(deviceIdOf(req));
    return { designs };
  });

  app.post('/api/designs', async (req, reply) => {
    const parsed = SaveDesignRequestSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid design', issues: parsed.error.issues });
    const design = await getRepo().createDesign(deviceIdOf(req), parsed.data);
    return reply.code(201).send({ design: design as DesignRecord });
  });

  app.get('/api/designs/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const design = await getRepo().getDesign(deviceIdOf(req), id);
    if (!design) return reply.code(404).send({ error: 'not found' });
    return { design };
  });

  app.put('/api/designs/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = UpdateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid update', issues: parsed.error.issues });
    const design = await getRepo().updateDesign(deviceIdOf(req), id, parsed.data);
    if (!design) return reply.code(404).send({ error: 'not found' });
    return { design };
  });

  app.delete('/api/designs/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const ok = await getRepo().deleteDesign(deviceIdOf(req), id);
    if (!ok) return reply.code(404).send({ error: 'not found' });
    return reply.code(204).send();
  });
}
