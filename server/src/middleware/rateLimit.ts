import type { FastifyReply, FastifyRequest } from 'fastify';
import { RATE_LIMITS, SESSION_SOFT_CAP, DEVICE_DAILY_HARD_CAP } from '../config';
import { getRepo } from '../db/repo';
import { deviceIdOf } from './authz';
import { logger } from '../lib/logger';

/**
 * Per-device, per-feature token-bucket rate limiting (§5.2). In-process buckets
 * (sufficient for a small fleet; swap for Redis when scaling past one machine).
 * A 429 carries Retry-After → the client shows "AI resting, deterministic mode".
 */
interface Bucket {
  tokens: number;
  updatedAt: number;
}
const buckets = new Map<string, Bucket>();

function take(key: string, perHour: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const refillPerMs = perHour / 3600_000;
  const b = buckets.get(key) ?? { tokens: perHour, updatedAt: now };
  b.tokens = Math.min(perHour, b.tokens + (now - b.updatedAt) * refillPerMs);
  b.updatedAt = now;
  if (b.tokens >= 1) {
    b.tokens -= 1;
    buckets.set(key, b);
    return { ok: true, retryAfter: 0 };
  }
  buckets.set(key, b);
  const retryAfter = Math.ceil((1 - b.tokens) / refillPerMs / 1000);
  return { ok: false, retryAfter };
}

/** Daily hard cap accounting (§5.2), backed by ai_usage counts. */
async function overDailyCap(deviceId: string): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 3600_000);
  const used = await getRepo().countUsageSince(deviceId, since);
  return used >= DEVICE_DAILY_HARD_CAP;
}

export function rateLimitFeature(feature: keyof typeof RATE_LIMITS) {
  const limit = RATE_LIMITS[feature];
  return async function (req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const deviceId = deviceIdOf(req);

    if (await overDailyCap(deviceId)) {
      logger.warn({ deviceId, feature }, 'rate-limit: daily hard cap reached');
      await reply
        .code(429)
        .header('Retry-After', '3600')
        .send({ error: 'daily AI limit reached', reason: 'rate-capped' });
      return;
    }

    const { ok, retryAfter } = take(`${deviceId}:${feature}`, limit?.perHour ?? 10);
    if (!ok) {
      logger.warn({ deviceId, feature, retryAfter }, 'rate-limit: bucket empty');
      await reply
        .code(429)
        .header('Retry-After', String(retryAfter))
        .send({ error: 'AI resting', reason: 'rate-capped', retryAfter });
      return;
    }
  };
}

export { SESSION_SOFT_CAP };
