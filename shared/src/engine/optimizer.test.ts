import { describe, it, expect } from 'vitest';
import { generateCandidates } from './optimizer';
import type { DesignBrief, EcosystemConfig } from '../schemas';

function base(env: 'pond' | 'tank' = 'pond'): EcosystemConfig {
  return {
    environment: env,
    intention: 'wildlife',
    volumeLitres: env === 'pond' ? 4000 : 120,
    selectedWildlife: [],
    acceptedRecommendations: { substrateId: null, plantIds: [], companionIds: [], featureIds: [] },
    seed: 4242,
  };
}
const brief: DesignBrief = { preferences: { biodiversityFocus: [] }, unparsed: [] };

describe('generateCandidates', () => {
  it('is deterministic: same seed → identical candidates', () => {
    const a = generateCandidates(brief, base(), 3, 99);
    const b = generateCandidates(brief, base(), 3, 99);
    expect(a).toEqual(b);
  });

  it('produces viable, fitness-ranked candidates', () => {
    const candidates = generateCandidates(brief, base(), 3, 1);
    expect(candidates.length).toBeGreaterThan(0);
    for (const c of candidates) expect(c.recommendations.viable).toBe(true);
    // ranked by fitness descending
    const totals = candidates.map((c) => c.fitness.total);
    expect([...totals].sort((x, y) => y - x)).toEqual(totals);
  });

  it('stays within the 150ms budget (spec §3.1)', () => {
    const t0 = performance.now();
    generateCandidates(brief, base(), 3, 5);
    expect(performance.now() - t0).toBeLessThan(150);
  });
});
