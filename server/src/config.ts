/** Operational constants (§5.2). Tunable knobs for rate limits, cost, model caps. */

/** Per-feature hourly rate limits, per device (§5.2). */
export const RATE_LIMITS: Record<string, { perHour: number }> = {
  'brief-intake': { perHour: 10 },
  narrate: { perHour: 30 },
  ecologist: { perHour: 40 },
};

/** Usage quotas (§5.2 / Addendum §A6.5). */
export const SESSION_SOFT_CAP = 40; // calls per session (soft)
export const DEVICE_DAILY_HARD_CAP = 200; // calls per device per day (hard)

/** Per-feature max output tokens (§5.2). */
export const MAX_TOKENS: Record<string, number> = {
  'brief-intake': 600,
  narrate: 350,
  ecologist: 800,
  'repair-phrasing': 300,
};

/** Per-feature temperature: structured (0.3) vs prose (0.7) (§5.2). */
export const TEMPERATURE: Record<string, number> = {
  'brief-intake': 0.3,
  'repair-phrasing': 0.3,
  narrate: 0.7,
  ecologist: 0.7,
};

/**
 * Claude Sonnet pricing (EUR per 1M tokens, approximate) for the cost dashboard
 * (§5.2). Used only for accounting/alerting, not billing.
 */
export const PRICE_PER_MTOK_EUR = { input: 2.8, output: 14.0 };

/** RAG retrieval (§5.4). */
export const RAG = {
  topK: 6,
  similarityFloor: 0.55,
  chunkTokens: 300,
  chunkOverlap: 50,
  embedDim: 1024,
};

/** Cost alert threshold (§5.2): €/active-device target. */
export const COST_TARGET_EUR_PER_DEVICE = 0.02;
