import { z } from 'zod';

// ───────────────────────── Core enums ─────────────────────────

export const EnvironmentTypeSchema = z.enum(['pond', 'tank']);
export type EnvironmentType = z.infer<typeof EnvironmentTypeSchema>;

export const IntentionSchema = z.enum(['sustainability', 'wildlife', 'aesthetic']);
export type Intention = z.infer<typeof IntentionSchema>;

export const SeasonSchema = z.enum(['spring', 'summer', 'autumn', 'winter']);
export type Season = z.infer<typeof SeasonSchema>;

export const WildlifeCategorySchema = z.enum(['fish', 'amphibian', 'invertebrate', 'bird']);
export type WildlifeCategory = z.infer<typeof WildlifeCategorySchema>;

export const DietSchema = z.enum([
  'herbivore',
  'omnivore',
  'carnivore',
  'detritivore',
  'insectivore',
]);
export type Diet = z.infer<typeof DietSchema>;

export const SwimZoneSchema = z.enum(['surface', 'mid', 'bottom', 'edge']);
export type SwimZone = z.infer<typeof SwimZoneSchema>;

export const PlantZoneSchema = z.enum(['submerged', 'floating', 'marginal', 'bog', 'carpet']);
export type PlantZone = z.infer<typeof PlantZoneSchema>;

export const LightNeedSchema = z.enum(['low', 'medium', 'high']);
export type LightNeed = z.infer<typeof LightNeedSchema>;

export const SeveritySchema = z.enum(['required', 'recommended', 'optional']);
export type Severity = z.infer<typeof SeveritySchema>;

// ───────────────────────── Range ─────────────────────────

/** Inclusive numeric range, validated [min, max]. */
export const RangeSchema = z.tuple([z.number(), z.number()]);
/** Kept as a hand type to preserve the v1.0 `readonly` tuple the engine relies on. */
export type Range = readonly [min: number, max: number];

export const WaterParamsSchema = z.object({
  ph: RangeSchema,
  tempC: RangeSchema,
  hardnessDGH: RangeSchema,
  minDepthCm: z.number(),
  flow: z.enum(['still', 'low', 'moderate']),
});
export interface WaterParams {
  ph: Range;
  tempC: Range;
  hardnessDGH: Range;
  minDepthCm: number;
  flow: 'still' | 'low' | 'moderate';
}
