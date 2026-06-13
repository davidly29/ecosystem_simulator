import type { DesignBrief, EnvironmentType } from '@ecotank/shared';
import type Anthropic from '@anthropic-ai/sdk';
import { MODEL } from '../client';
import { MAX_TOKENS, TEMPERATURE } from '../../config';
import { catalogueDigest } from '../context';
import { asUserData } from '../../middleware/sanitize';
import { CONTRACT_PREAMBLE, EMIT_BRIEF_TOOL } from './shared';
import { validateBrief, collectUnknownBriefIds, sanitiseBrief } from '../ground';

const SYSTEM = `${CONTRACT_PREAMBLE}

Your job: convert the user's free-text description of their desired pond/tank into a DesignBrief via the emit_brief tool.
- You may ONLY reference ids from the catalogue digest provided.
- If the user names a species not in the catalogue, find the closest catalogue match; if none is reasonable, put the original phrase in "unparsed".
- Never invent ids. Do not give advice. Extract constraints only.
- A contradictory brief (e.g. "self-cleaning tank with twenty goldfish") is captured faithfully — surfacing the contradiction is the engine's job, not yours.`;

export interface BriefIntakeOutcome {
  brief: DesignBrief;
  repairs: number;
  usage: { inputTokens: number; outputTokens: number };
}

/**
 * F2 — brief intake (§5.3). Forced tool-use → grounding gate → one repair
 * round-trip → sanitise. On model failure throws; the route maps that to a 503
 * so the client falls back to deterministic Tier-1.
 */
export async function parseBrief(
  anthropic: Anthropic,
  text: string,
  env: EnvironmentType,
): Promise<BriefIntakeOutcome> {
  const digest = catalogueDigest(env);
  const baseUser = `Catalogue digest:\n${digest}\n\n${asUserData('user_brief', text)}\n\nEmit a DesignBrief via the emit_brief tool.`;

  let inputTokens = 0;
  let outputTokens = 0;
  let repairs = 0;

  const call = async (user: string): Promise<unknown> => {
    const res = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS['brief-intake']!,
      temperature: TEMPERATURE['brief-intake']!,
      system: SYSTEM,
      tools: [EMIT_BRIEF_TOOL],
      tool_choice: { type: 'tool', name: 'emit_brief' },
      messages: [{ role: 'user', content: user }],
    });
    inputTokens += res.usage.input_tokens;
    outputTokens += res.usage.output_tokens;
    const block = res.content.find((b) => b.type === 'tool_use');
    return block && block.type === 'tool_use' ? block.input : null;
  };

  let raw = await call(baseUser);
  let brief = validateBrief(raw);
  if (!brief) throw new Error('brief-intake: invalid tool output');

  let unknown = collectUnknownBriefIds(brief);
  if (unknown.length > 0) {
    repairs = 1;
    raw = await call(
      `${baseUser}\n\nThese ids do not exist: ${unknown.join(', ')}. Re-emit using ONLY ids from the digest, or move the concept to "unparsed".`,
    );
    const reparsed = validateBrief(raw);
    if (reparsed) brief = reparsed;
  }

  // Final gate: anything still unknown is dropped to `unparsed` (§5.3).
  const grounded = sanitiseBrief(brief, env);
  return { brief: grounded, repairs, usage: { inputTokens, outputTokens } };
}
