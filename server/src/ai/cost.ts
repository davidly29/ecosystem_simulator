import { PRICE_PER_MTOK_EUR } from '../config';
import { getRepo } from '../db/repo';
import { logger } from '../lib/logger';

/** Token → €cost (§5.2). Accounting only, not billing. */
export function computeCostEur(inputTokens: number, outputTokens: number): number {
  return (
    (inputTokens / 1_000_000) * PRICE_PER_MTOK_EUR.input +
    (outputTokens / 1_000_000) * PRICE_PER_MTOK_EUR.output
  );
}

/**
 * Record one model call for the cost dashboard (§5.2). Fire-and-forget so it
 * never blocks the response; failures are logged, not surfaced.
 */
export function recordUsage(
  deviceId: string,
  feature: string,
  usage: { inputTokens: number; outputTokens: number; latencyMs: number },
): void {
  const costEur = computeCostEur(usage.inputTokens, usage.outputTokens);
  logger.info(
    { deviceId, feature, ...usage, costEur: Number(costEur.toFixed(5)) },
    'ai: call recorded',
  );
  void getRepo()
    .recordUsage(deviceId, {
      feature,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costEur,
      latencyMs: usage.latencyMs,
    })
    .catch((err) => logger.error({ err }, 'ai: usage record failed'));
}
