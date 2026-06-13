import type { FastifyReply, FastifyRequest } from 'fastify';
import { verifyDeviceToken } from '../lib/jwt';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by `requireDevice` from the *verified* token — never from the body. */
    deviceId?: string;
  }
}

/** Extract a device token from the Authorization header or the refresh cookie. */
function extractToken(req: FastifyRequest): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookie = req.cookies?.['ecotank_device'];
  return cookie ?? null;
}

/**
 * Authorization (§2.4 / §3.3 A01): default-deny. Re-derives deviceId from the
 * verified JWT server-side and attaches it to the request. Routes filter by it;
 * the client cannot specify whose data it reads.
 */
export async function requireDevice(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    await reply.code(401).send({ error: 'missing device token' });
    return;
  }
  const claims = verifyDeviceToken(token);
  if (!claims) {
    await reply.code(401).send({ error: 'invalid or expired device token' });
    return;
  }
  req.deviceId = claims.sub;
}

/** Helper for routes: the verified deviceId (throws if requireDevice was not run). */
export function deviceIdOf(req: FastifyRequest): string {
  if (!req.deviceId) throw new Error('deviceId missing — requireDevice not applied');
  return req.deviceId;
}
