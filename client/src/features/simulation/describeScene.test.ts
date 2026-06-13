import { describe, it, expect } from 'vitest';
import { describeScene } from './describeScene';
import { getWildlife, type EcosystemConfig } from '@ecotank/shared';

/** The canvas a11y mirror (spec §3.2) must convey the scene in words. */
const pond: EcosystemConfig = {
  environment: 'pond',
  intention: 'wildlife',
  volumeLitres: 4000,
  selectedWildlife: [{ wildlifeId: 'common-frog', count: 3 }],
  acceptedRecommendations: { substrateId: 'clay-loam', plantIds: [{ plantId: 'hornwort', count: 4 }], companionIds: [], featureIds: [] },
  seed: 7,
};

describe('describeScene', () => {
  it('produces a label naming the environment, time, and a stocked animal', () => {
    const scene = describeScene(pond, 120);
    expect(scene.label).toMatch(/^Pond, day 120/);
    const frog = getWildlife('common-frog').name;
    expect(scene.label).toContain(frog);
    expect(scene.wildlife.some((w) => w.name === frog && w.count === 3)).toBe(true);
  });

  it('mirrors plant growth as a percentage', () => {
    const scene = describeScene(pond, 200);
    const hornwort = scene.plants.find((p) => p.name.toLowerCase().includes('hornwort'));
    expect(hornwort).toBeDefined();
    expect(hornwort!.growthPct).toBeGreaterThanOrEqual(0);
    expect(hornwort!.growthPct).toBeLessThanOrEqual(100);
  });

  it('uses weeks for a tank', () => {
    const scene = describeScene({ ...pond, environment: 'tank', volumeLitres: 120 }, 21);
    expect(scene.timeLabel).toMatch(/^week \d/);
  });
});
