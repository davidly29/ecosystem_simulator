import { z } from 'zod';
import {
  EnvironmentTypeSchema,
  WildlifeCategorySchema,
  DietSchema,
  SwimZoneSchema,
  PlantZoneSchema,
  LightNeedSchema,
  SeasonSchema,
  RangeSchema,
  WaterParamsSchema,
  type Range,
  type WaterParams,
  type EnvironmentType,
  type WildlifeCategory,
  type Diet,
  type SwimZone,
  type PlantZone,
  type LightNeed,
  type Season,
} from './primitives';

// ───────────────────────── Sprite spec (v1.0 §5) ─────────────────────────

export const SpriteKindSchema = z.enum([
  'fish',
  'shrimp',
  'snail',
  'frog',
  'newt',
  'larva',
  'duck',
  'plantStalks',
  'plantRosette',
  'plantFloating',
  'plantCarpet',
  'feature',
]);

export const SpriteSpecSchema = z.object({
  kind: SpriteKindSchema,
  bodyHex: z.string(),
  accentHex: z.string(),
  sizeU: z.number(),
  params: z.record(z.string(), z.number()),
});
export interface SpriteSpec {
  kind: z.infer<typeof SpriteKindSchema>;
  bodyHex: string;
  accentHex: string;
  sizeU: number;
  params: Record<string, number>;
}

// ───────────────────────── Wildlife ─────────────────────────

const SeasonalBehaviourSchema = z
  .record(SeasonSchema, z.enum(['dormant', 'breeding', 'active', 'absent']))
  .optional();

export const WildlifeEntitySchema = z.object({
  id: z.string(),
  name: z.string(),
  latinName: z.string(),
  category: WildlifeCategorySchema,
  environments: z.array(EnvironmentTypeSchema),
  water: WaterParamsSchema,
  diet: DietSchema,
  foodSourceIds: z.array(z.string()),
  companionIds: z.array(z.string()),
  threatIds: z.array(z.string()),
  minGroupSize: z.number(),
  adultSizeCm: z.number(),
  bioloadUnits: z.number(),
  swimZone: SwimZoneSchema,
  seasonalBehaviour: SeasonalBehaviourSchema,
  sprite: SpriteSpecSchema,
  description: z.string(),
});
export interface WildlifeEntity {
  id: string;
  name: string;
  latinName: string;
  category: WildlifeCategory;
  environments: EnvironmentType[];
  water: WaterParams;
  diet: Diet;
  foodSourceIds: string[];
  companionIds: string[];
  threatIds: string[];
  minGroupSize: number;
  adultSizeCm: number;
  bioloadUnits: number;
  swimZone: SwimZone;
  seasonalBehaviour?: Partial<Record<Season, 'dormant' | 'breeding' | 'active' | 'absent'>>;
  sprite: SpriteSpec;
  description: string;
}

// ───────────────────────── Plants ─────────────────────────

export const PlantEntitySchema = z.object({
  id: z.string(),
  name: z.string(),
  latinName: z.string(),
  environments: z.array(EnvironmentTypeSchema),
  zone: PlantZoneSchema,
  light: LightNeedSchema,
  ph: RangeSchema,
  tempC: RangeSchema,
  substrateIds: z.array(z.string()),
  compatibleWildlifeIds: z.array(z.string()),
  incompatibleWildlifeIds: z.array(z.string()),
  oxygenationScore: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  filtrationScore: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  growthRate: z.enum(['slow', 'medium', 'fast']),
  matureHeightCm: z.number(),
  seasonalPalette: z.object({
    spring: z.string(),
    summer: z.string(),
    autumn: z.string(),
    winter: z.string(),
  }),
  sprite: SpriteSpecSchema,
  description: z.string(),
});
export interface PlantEntity {
  id: string;
  name: string;
  latinName: string;
  environments: EnvironmentType[];
  zone: PlantZone;
  light: LightNeed;
  ph: Range;
  tempC: Range;
  substrateIds: string[];
  compatibleWildlifeIds: string[];
  incompatibleWildlifeIds: string[];
  oxygenationScore: 0 | 1 | 2 | 3;
  filtrationScore: 0 | 1 | 2 | 3;
  growthRate: 'slow' | 'medium' | 'fast';
  matureHeightCm: number;
  seasonalPalette: Record<Season, string>;
  sprite: SpriteSpec;
  description: string;
}

// ───────────────────────── Substrate & features ─────────────────────────

export const SubstrateTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  environments: z.array(EnvironmentTypeSchema),
  phEffect: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  plantAnchorQuality: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  burrowFriendly: z.boolean(),
  colour: z.string(),
  textureSeed: z.number(),
  description: z.string(),
});
export interface SubstrateType {
  id: string;
  name: string;
  environments: EnvironmentType[];
  phEffect: -1 | 0 | 1;
  plantAnchorQuality: 0 | 1 | 2 | 3;
  burrowFriendly: boolean;
  colour: string;
  textureSeed: number;
  description: string;
}

export const HabitatFeatureSchema = z.object({
  id: z.string(),
  name: z.string(),
  environments: z.array(EnvironmentTypeSchema),
  benefitsWildlifeIds: z.array(z.string()),
  requiredFor: z.array(z.string()),
  sprite: SpriteSpecSchema,
  description: z.string(),
});
export interface HabitatFeature {
  id: string;
  name: string;
  environments: EnvironmentType[];
  benefitsWildlifeIds: string[];
  requiredFor: string[];
  sprite: SpriteSpec;
  description: string;
}
