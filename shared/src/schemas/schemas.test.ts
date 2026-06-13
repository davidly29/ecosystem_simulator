import { describe, it, expect } from 'vitest';
import { EcosystemConfigSchema, DesignBriefSchema, RumEventSchema } from './index';

/** Every wire schema round-trips; malformed input rejects (spec §3.4). */
describe('schemas', () => {
  const validConfig = {
    environment: 'pond',
    intention: 'wildlife',
    volumeLitres: 4000,
    selectedWildlife: [{ wildlifeId: 'common-frog', count: 3 }],
    acceptedRecommendations: { substrateId: 'clay-loam', plantIds: [], companionIds: [], featureIds: [] },
    seed: 1,
  };

  it('accepts a valid EcosystemConfig', () => {
    expect(EcosystemConfigSchema.safeParse(validConfig).success).toBe(true);
  });

  it('rejects out-of-range volume', () => {
    expect(EcosystemConfigSchema.safeParse({ ...validConfig, volumeLitres: 999999 }).success).toBe(false);
  });

  it('rejects a bad environment enum', () => {
    expect(EcosystemConfigSchema.safeParse({ ...validConfig, environment: 'ocean' }).success).toBe(false);
  });

  it('DesignBrief applies array defaults', () => {
    const parsed = DesignBriefSchema.parse({ preferences: {} });
    expect(parsed.unparsed).toEqual([]);
    expect(parsed.mustIncludeWildlifeIds).toEqual([]);
    expect(parsed.preferences.biodiversityFocus).toEqual([]);
  });

  it('RumEvent rejects an unknown metric', () => {
    expect(RumEventSchema.safeParse({ metric: 'XYZ', value: 1, route: '/' }).success).toBe(false);
  });
});
