import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { randomUUID } from 'node:crypto';
import { corsOrigins } from './env';
import { logger } from './lib/logger';
import { helmetOptions } from './middleware/security';
import { healthRoutes } from './routes/health';
import { sessionRoutes } from './routes/session';
import { catalogueRoutes } from './routes/catalogue';
import { designRoutes } from './routes/designs';
import { feedbackRoutes } from './routes/feedback';
import { rumRoutes } from './routes/rum';
import { aiRoutes } from './routes/ai';

/**
 * Fastify app factory (§2.1). Registers security middleware, then routes. AI and
 * designs routes are registered under their own plugin scope so per-scope hooks
 * (authz, rate-limit) don't leak onto public routes (health, session, rum).
 */
export async function buildApp() {
  const app = Fastify({
    loggerInstance: logger,
    trustProxy: true,
    genReqId: (req) => (req.headers['x-request-id'] as string) ?? randomUUID(),
    bodyLimit: 256 * 1024,
  });

  await app.register(helmet, helmetOptions);
  await app.register(cors, {
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  });
  await app.register(cookie);
  // Global flood protection (per-feature AI limits are separate, §5.2).
  await app.register(rateLimit, { global: false, max: 120, timeWindow: '1 minute' });

  // Public routes (no device token).
  await app.register(healthRoutes);
  await app.register(sessionRoutes);
  await app.register(catalogueRoutes);
  await app.register(rumRoutes);

  // Scoped routes (own preHandlers: authz + rate-limit).
  await app.register(designRoutes);
  await app.register(feedbackRoutes);
  await app.register(aiRoutes);

  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    req.log.error({ err }, 'unhandled route error');
    const status = err.statusCode ?? 500;
    reply.code(status).send({ error: status >= 500 ? 'internal error' : err.message });
  });

  return app;
}
