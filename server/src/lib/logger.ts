import { pino } from 'pino';
import { env, isProd } from '../env';

/**
 * Structured logging (§3.3 A09): pino. Every AI call, authz decision, and
 * rate-limit trip is logged with a trace/request id. No PII or secrets.
 */
export const logger = pino({
  level: isProd ? 'info' : 'debug',
  transport: isProd
    ? undefined
    : { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } },
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', '*.apiKey', '*.token'],
    remove: true,
  },
  base: { service: 'ecotank-server', env: env.NODE_ENV },
});
