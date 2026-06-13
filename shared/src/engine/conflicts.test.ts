import { describe, it, expect } from 'vitest';
import { detectConflicts } from './conflicts';
import { buildRecommendations } from './recommend';
import type { EcosystemConfig } from '../schemas';

/** Conflict-detection truth table (spec §3.4): every ConflictReport.kind. */
function cfg(partial: Partial<EcosystemConfig>): EcosystemConfig {
  return {
    environment: 'tank',
    intention: 'sustainability',
    volumeLitres: 120,
    selectedWildlife: [],
    acceptedRecommendations: { substrateId: null, plantIds: [], companionIds: [], featureIds: [] },
    seed: 42,
    ...partial,
  };
}

describe('detectConflicts', () => {
  it('flags predation: betta will hunt cherry shrimp', () => {
    const conflicts = detectConflicts(
      cfg({ selectedWildlife: [{ wildlifeId: 'betta', count: 1 }, { wildlifeId: 'cherry-shrimp', count: 10 }] }),
    );
    expect(conflicts.some((c) => c.kind === 'predation')).toBe(true);
    expect(buildRecommendations(cfg({ selectedWildlife: [{ wildlifeId: 'betta', count: 1 }, { wildlifeId: 'cherry-shrimp', count: 10 }] })).viable).toBe(false);
  });

  it('flags depth: koi need more depth than a tiny pond gives', () => {
    const conflicts = detectConflicts(
      cfg({ environment: 'pond', volumeLitres: 1000, selectedWildlife: [{ wildlifeId: 'koi', count: 2 }] }),
    );
    expect(conflicts.some((c) => c.kind === 'depth')).toBe(true);
  });

  it('flags environment: a pond fish in a tank', () => {
    const conflicts = detectConflicts(
      cfg({ environment: 'tank', selectedWildlife: [{ wildlifeId: 'koi', count: 1 }] }),
    );
    expect(conflicts.some((c) => c.kind === 'environment')).toBe(true);
  });

  it('flags group-size: a lone shoaling species', () => {
    const conflicts = detectConflicts(
      cfg({ selectedWildlife: [{ wildlifeId: 'neon-tetra', count: 1 }] }),
    );
    expect(conflicts.some((c) => c.kind === 'group-size')).toBe(true);
  });

  it('a sensible single-species stocking is viable', () => {
    const rec = buildRecommendations(
      cfg({ selectedWildlife: [{ wildlifeId: 'neon-tetra', count: 8 }] }),
    );
    expect(rec.viable).toBe(true);
    expect(rec.conflicts.filter((c) => c.kind !== 'bioload')).toHaveLength(0);
  });
});
