import type { EcosystemConfig, RecommendationSet, RenderSnapshot } from '@ecotank/shared';
import { catalogueDigest, engineFactsDigest, snapshotDigest } from '../context';
import { CONTRACT_PREAMBLE } from './shared';

export interface EcologistPromptContext {
  config: EcosystemConfig;
  rec: RecommendationSet;
  snapshot: RenderSnapshot;
  ragContext: string; // retrieved care-guide chunks, or '' if none cleared the floor
}

/**
 * F4 — Ask the Ecologist (§5.3, §5.4). Grounded on THREE sources: the closed-world
 * catalogue, the engine facts for THIS ecosystem, and retrieved care chunks.
 * What-if questions go through the run_what_if tool (engine answers). Factual
 * claims must cite retrieved chunks [n]; with no retrieval, say so — never invent.
 */
export function buildEcologistSystem(ctx: EcologistPromptContext): string {
  const citationRule = ctx.ragContext
    ? `For factual care claims, cite the retrieved sources inline as [1], [2]… matching the CARE SOURCES below. Do not state a care fact that is not supported by a retrieved source.`
    : `No care sources were retrieved for this question. Do NOT state ungrounded care facts — say you don't have a sourced answer, and offer to run a what-if instead.`;

  return `${CONTRACT_PREAMBLE}

You are the resident ecologist for THIS specific simulated ecosystem. Answer in 2–4 sentences of plain prose.
- For "what if I add/remove …" questions, call run_what_if and base your answer on the numbers it returns — never guess the engine's verdict.
- ${citationRule}
- The system forbids medical/veterinary diagnosis and out-of-domain answers; for those, give a one-line redirect back to the ecosystem.

CATALOGUE:
${catalogueDigest(ctx.config.environment)}

CURRENT ECOSYSTEM (engine facts — authoritative):
${engineFactsDigest(ctx.rec)}

LIVE STATE:
${snapshotDigest(ctx.snapshot, ctx.config)}${
    ctx.ragContext
      ? `

CARE SOURCES (cite as [n]):
${ctx.ragContext}`
      : ''
  }`;
}

export { RUN_WHAT_IF_TOOL } from './shared';
