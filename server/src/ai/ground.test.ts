import { describe, it, expect } from 'vitest';
import { validateBrief, collectUnknownBriefIds, sanitiseBrief } from './ground';
import type { DesignBrief } from '@ecotank/shared';

/**
 * Grounding gate (spec §5.3): the structural defence against hallucinated ids and
 * prompt injection. A model can never push a non-catalogue id past this.
 */
function brief(partial: Partial<DesignBrief>): DesignBrief {
  return { preferences: { biodiversityFocus: [] }, unparsed: [], ...partial };
}

describe('grounding gate', () => {
  it('validates a well-formed brief', () => {
    expect(validateBrief({ preferences: {}, unparsed: [] })).not.toBeNull();
  });

  it('rejects a malformed brief', () => {
    expect(validateBrief({ environment: 'ocean' })).toBeNull();
  });

  it('flags catalogue-id violations', () => {
    const unknown = collectUnknownBriefIds(brief({ mustIncludeWildlifeIds: ['koi', 'axolotl'] }));
    expect(unknown).toContain('axolotl');
    expect(unknown).not.toContain('koi');
  });

  it('drops unknown ids to unparsed and keeps valid ones', () => {
    const out = sanitiseBrief(brief({ mustIncludeWildlifeIds: ['koi', 'axolotl'] }), 'pond');
    expect(out.mustIncludeWildlifeIds).toEqual(['koi']);
    expect(out.unparsed).toContain('axolotl');
  });

  it('clamps volume to the environment range', () => {
    const out = sanitiseBrief(brief({ environment: 'tank', volumeLitres: 99999 }), 'tank');
    expect(out.volumeLitres).toBeLessThanOrEqual(500);
  });
});
