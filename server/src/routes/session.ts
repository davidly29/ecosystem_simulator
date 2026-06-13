import type { FastifyInstance } from 'fastify';
import type { SessionResponse } from '@ecotank/shared';
import { issueDeviceToken, verifyDeviceToken } from '../lib/jwt';
import { env, isProd } from '../env';

/**
 * POST /api/session (§2.4): issue a device token. If a valid refresh cookie is
 * present, reuse its deviceId (so saved designs survive a token refresh);
 * otherwise mint a fresh opaque deviceId. The cookie is Secure;HttpOnly;Strict.
 */
export async function sessionRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/session', async (req, reply) => {
    const existing = req.cookies?.['ecotank_device'];
    const claims = existing ? verifyDeviceToken(existing) : null;

    const { token, expiresAt } = issueDeviceToken(claims?.sub);

    reply.setCookie('ecotank_device', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/',
      maxAge: env.SESSION_TTL_HOURS * 3600,
    });

    const body: SessionResponse = { token, expiresAt: expiresAt.toISOString() };
    return reply.send(body);
  });
}
