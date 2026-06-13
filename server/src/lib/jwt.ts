import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../env';

/**
 * Device-token JWT (§2.4): short-lived (24h) HS256 token carrying an opaque
 * deviceId. The server re-derives deviceId from the *verified* token on every
 * request; the client never sends a deviceId in the body.
 */
export interface DeviceClaims {
  sub: string; // deviceId (opaque UUID)
  typ: 'device';
}

const TTL_SECONDS = env.SESSION_TTL_HOURS * 3600;

export function issueDeviceToken(deviceId: string = randomUUID()): {
  token: string;
  deviceId: string;
  expiresAt: Date;
} {
  const token = jwt.sign({ typ: 'device' } satisfies Omit<DeviceClaims, 'sub'>, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: deviceId,
    expiresIn: TTL_SECONDS,
  });
  return { token, deviceId, expiresAt: new Date(Date.now() + TTL_SECONDS * 1000) };
}

export function verifyDeviceToken(token: string): DeviceClaims | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded === 'string') return null;
    if (decoded.typ !== 'device' || typeof decoded.sub !== 'string') return null;
    return { sub: decoded.sub, typ: 'device' };
  } catch {
    return null;
  }
}

export { randomUUID };
