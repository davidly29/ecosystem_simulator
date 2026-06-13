import { z } from 'zod';

/**
 * Validated environment (§2.6 — Zod at every boundary, including config).
 * Secrets live only here, server-side. Missing optional integrations degrade
 * gracefully rather than crashing (DB → in-memory; no AI key → 503 + Tier-1
 * fallback on the client).
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(8787),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),

  JWT_SECRET: z.string().min(8).default('dev-only-insecure-secret-change-me'),
  SESSION_TTL_HOURS: z.coerce.number().int().default(24),

  DATABASE_URL: z.string().optional(),

  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('claude-sonnet-4-6'),

  VOYAGE_API_KEY: z.string().optional(),
  EMBED_MODEL: z.string().default('voyage-3'),

  ADMIN_TOKEN: z.string().optional(),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('[env] invalid configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid server environment configuration');
}

export const env = parsed.data;

export const isProd = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (isProd && env.JWT_SECRET === 'dev-only-insecure-secret-change-me') {
  throw new Error('JWT_SECRET must be set to a real secret in production');
}

export const hasDb = Boolean(env.DATABASE_URL);
export const hasAi = Boolean(env.ANTHROPIC_API_KEY);
export const hasEmbeddings = Boolean(env.VOYAGE_API_KEY);
