import type { RepairPlan, EnvironmentType } from '@ecotank/shared';
import type Anthropic from '@anthropic-ai/sdk';
import { MODEL } from '../client';
import { MAX_TOKENS, TEMPERATURE } from '../../config';
import { catalogueDigest } from '../context';
import { CONTRACT_PREAMBLE } from './shared';
import { stripMarkdown } from '../ground';

/**
 * F5 — conflict-resolution phrasing (§5.3). The repair PLANS are computed by the
 * deterministic engine (engine/repair); the model only rewrites each plan's
 * description into an encouraging one-liner. It cannot change which plans exist.
 */
export async function phraseRepairs(
  anthropic: Anthropic,
  plans: RepairPlan[],
  env: EnvironmentType,
): Promise<{ phrased: string[]; usage: { inputTokens: number; outputTokens: number } }> {
  if (plans.length === 0) return { phrased: [], usage: { inputTokens: 0, outputTokens: 0 } };

  const system = `${CONTRACT_PREAMBLE}

You are given a list of fixes the engine computed for a non-viable design. For EACH fix, write one short, encouraging sentence (≤18 words) telling the user what the change does and why it helps. Return a JSON array of strings, same length and order. Do not add or drop fixes.`;

  const user = `Catalogue (for names):\n${catalogueDigest(env)}\n\nFixes:\n${plans
    .map(
      (p, i) =>
        `${i + 1}. [${p.kind}] ${p.description} (fitness ${p.fitnessBefore} → ${p.fitnessAfter})`,
    )
    .join('\n')}\n\nReturn ONLY the JSON array.`;

  const res = await anthropic.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS['repair-phrasing']!,
    temperature: TEMPERATURE['repair-phrasing']!,
    system,
    messages: [{ role: 'user', content: user }],
  });

  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  let phrased: string[] = [];
  try {
    const parsed = JSON.parse(stripMarkdown(text)) as unknown;
    if (Array.isArray(parsed)) phrased = parsed.map((x) => String(x)).slice(0, plans.length);
  } catch {
    phrased = [];
  }
  // Fall back to the deterministic descriptions for any missing entries.
  const out = plans.map((p, i) => phrased[i] ?? p.description);
  return {
    phrased: out,
    usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
  };
}
