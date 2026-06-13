import type { DesignBrief, EnvironmentType } from '@ecotank/shared';
import { DesignBriefSchema, hasWildlife, hasPlant } from '@ecotank/shared';

/**
 * Grounding gate (§5.3 / Addendum §A6.4). The engine is the validator of last
 * resort; this gate is the structural defence: zod-validate → id-check against
 * the catalogue → (caller does one repair round-trip) → on remaining unknowns,
 * drop them to `unparsed`. The model literally cannot inject a non-catalogue id.
 */

export function validateBrief(json: unknown): DesignBrief | null {
  const r = DesignBriefSchema.safeParse(json);
  return r.success ? r.data : null;
}

/** Catalogue-id violations in a brief (the trigger for a repair round-trip). */
export function collectUnknownBriefIds(brief: DesignBrief): string[] {
  const bad: string[] = [];
  (brief.mustIncludeWildlifeIds ?? []).forEach((id) => !hasWildlife(id) && bad.push(id));
  (brief.mustExcludeWildlifeIds ?? []).forEach((id) => !hasWildlife(id) && bad.push(id));
  (brief.mustIncludePlantIds ?? []).forEach((id) => !hasPlant(id) && bad.push(id));
  return [...new Set(bad)];
}

const VOLUME_RANGE: Record<EnvironmentType, [number, number]> = {
  tank: [50, 500],
  pond: [1000, 20000],
};

/**
 * Final sanitise: clamp volume to the environment's slider range and move any
 * still-unknown ids out of the constraint arrays into `unparsed` so the rest of
 * the pipeline only ever sees valid catalogue ids (§5.3).
 */
export function sanitiseBrief(brief: DesignBrief, env: EnvironmentType): DesignBrief {
  const out: DesignBrief = {
    ...brief,
    preferences: brief.preferences ?? { biodiversityFocus: [] },
    unparsed: [...(brief.unparsed ?? [])],
  };

  if (typeof out.volumeLitres === 'number') {
    const [lo, hi] = VOLUME_RANGE[out.environment ?? env];
    out.volumeLitres = Math.max(lo, Math.min(hi, out.volumeLitres));
  }

  const dropUnknown = (ids: string[] | undefined, ok: (id: string) => boolean): string[] => {
    if (!ids) return [];
    const kept: string[] = [];
    for (const id of ids) {
      if (ok(id)) kept.push(id);
      else out.unparsed.push(id);
    }
    return kept;
  };
  out.mustIncludeWildlifeIds = dropUnknown(out.mustIncludeWildlifeIds, hasWildlife);
  out.mustExcludeWildlifeIds = dropUnknown(out.mustExcludeWildlifeIds, hasWildlife);
  out.mustIncludePlantIds = dropUnknown(out.mustIncludePlantIds, hasPlant);
  out.unparsed = [...new Set(out.unparsed)];
  return out;
}

/** Strip markdown fences/emphasis from prose surfaces (§A6.4 step 4). */
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[*_`#>]/g, '')
    .trim();
}
