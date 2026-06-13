import type { FastifyHelmetOptions } from '@fastify/helmet';

/**
 * Security headers (§3.3 A05). The API serves JSON only, so its own CSP is
 * locked down hard (no scripts at all). The SPA's CSP is set at the edge
 * (client/public/_headers for Cloudflare Pages). HSTS/nosniff/referrer here.
 */
export const helmetOptions: FastifyHelmetOptions = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
  hsts: { maxAge: 15552000, includeSubDomains: true },
  referrerPolicy: { policy: 'no-referrer' },
  crossOriginResourcePolicy: { policy: 'same-site' },
  // API has no embedded resources; keep COEP off to avoid breaking simple CORS.
  crossOriginEmbedderPolicy: false,
};
