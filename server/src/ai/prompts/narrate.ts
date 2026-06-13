import type { EcosystemConfig, RecommendationSet } from '@ecotank/shared';
import { engineFactsDigest } from '../context';
import { CONTRACT_PREAMBLE } from './shared';

export type NarrateGroup = 'substrate' | 'plants' | 'companions' | 'features' | 'overview';

const GROUP_FOCUS: Record<NarrateGroup, string> = {
  substrate: 'why this substrate suits the planned plants and wildlife',
  plants: 'how these plants oxygenate, filter, and shelter the wildlife',
  companions: 'how these companions share zones and trophic roles without conflict',
  features: 'what each feature provides and which wildlife needs it',
  overview: 'how the whole ecosystem balances (water, nutrients, biodiversity)',
};

/**
 * F3 — narrated recommendations (§5.3). Grounded ONLY on the already-computed
 * engine facts digest; the model claims nothing not present in it. Streamed.
 */
export function buildNarratePrompt(
  config: EcosystemConfig,
  rec: RecommendationSet,
  group: NarrateGroup,
): { system: string; user: string } {
  const system = `${CONTRACT_PREAMBLE}

You explain WHY a computed ecosystem design works, in 2–3 short sentences of plain prose. Use ONLY the facts in the digest below — never add species, numbers, or claims that are not present. Focus on: ${GROUP_FOCUS[group]}. Do not list items the user can already see; explain the reasoning that connects them.`;

  const user = `Environment: ${config.environment}, intention: ${config.intention}, volume: ${config.volumeLitres} L.

ENGINE FACTS (your only source of truth):
${engineFactsDigest(rec)}

Write the explanation for the "${group}" section now.`;

  return { system, user };
}
