import { describe, it, expect } from 'vitest';
import { clock } from './clock';
import type { Season } from '../schemas';

/** Seasonal model maths at boundaries (spec §3.4). Sim starts April 1 (spring). */
describe('clock', () => {
  it('day 0 is spring (April 1 start)', () => {
    expect(clock(0).season).toBe('spring');
  });

  it('cycles through all four seasons across a year', () => {
    const seen = new Set<Season>();
    for (let d = 0; d < 365; d += 5) seen.add(clock(d).season);
    expect(seen).toEqual(new Set(['spring', 'summer', 'autumn', 'winter']));
  });

  it('seasonBlend stays in [0,1]', () => {
    for (let d = 0; d < 365; d += 7) {
      const b = clock(d).seasonBlend;
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(1);
    }
  });
});
