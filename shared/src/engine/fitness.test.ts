import { describe, it, expect } from 'vitest';
import { fitness } from './fitness';
import type { EcosystemConfig, Intention } from '../schemas';

function cfg(intention: Intention, partial: Partial<EcosystemConfig> = {}): EcosystemConfig {
  return {
    environment: 'pond',
    intention,
    volumeLitres: 4000,
    selectedWildlife: [{ wildlifeId: 'common-frog', count: 3 }],
    acceptedRecommendations: { substrateId: 'clay-loam', plantIds: [], companionIds: [], featureIds: [] },
    seed: 7,
    ...partial,
  };
}

describe('fitness', () => {
  it('returns a 0–100 total with six axes', () => {
    const r = fitness(cfg('wildlife'));
    expect(r.total).toBeGreaterThanOrEqual(0);
    expect(r.total).toBeLessThanOrEqual(100);
    expect(Object.keys(r.axes)).toEqual(
      expect.arrayContaining(['viability', 'waterStability', 'nutrientLoop', 'biodiversity', 'aesthetic', 'effort']),
    );
  });

  it('uses a different weight row per intention', () => {
    const wildlife = fitness(cfg('wildlife')).intentionWeights;
    const aesthetic = fitness(cfg('aesthetic')).intentionWeights;
    expect(wildlife).not.toEqual(aesthetic);
  });

  it('a hard conflict gates the total to a low score', () => {
    const broken = fitness(
      cfg('wildlife', {
        environment: 'tank',
        volumeLitres: 120,
        selectedWildlife: [{ wildlifeId: 'betta', count: 1 }, { wildlifeId: 'cherry-shrimp', count: 10 }],
        acceptedRecommendations: { substrateId: null, plantIds: [], companionIds: [], featureIds: [] },
      }),
    );
    expect(broken.total).toBeLessThan(fitness(cfg('wildlife')).total);
  });
});
