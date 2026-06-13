import { z } from 'zod';
import {
  EnvironmentTypeSchema,
  IntentionSchema,
  SeasonSchema,
  type EnvironmentType,
  type Intention,
  type Season,
} from './primitives';

// ───────────────────────── User configuration ─────────────────────────

const CountedWildlifeSchema = z.object({
  wildlifeId: z.string(),
  count: z.number().int().min(1).max(50),
});
const CountedPlantSchema = z.object({
  plantId: z.string(),
  count: z.number().int().min(1).max(50),
});

export const AcceptedRecommendationsSchema = z.object({
  substrateId: z.string().nullable(),
  plantIds: z.array(CountedPlantSchema),
  companionIds: z.array(CountedWildlifeSchema),
  featureIds: z.array(z.string()),
});

/**
 * EcosystemConfig crosses the wire (saved designs, AI proxy) — this Zod schema is
 * the single source of truth (v1.0 §2). Validated server-side before any DB insert.
 */
export const EcosystemConfigSchema = z.object({
  environment: EnvironmentTypeSchema,
  intention: IntentionSchema,
  volumeLitres: z.number().int().min(50).max(20000),
  selectedWildlife: z.array(CountedWildlifeSchema),
  acceptedRecommendations: AcceptedRecommendationsSchema,
  seed: z.number(),
});
export interface EcosystemConfig {
  environment: EnvironmentType;
  intention: Intention;
  volumeLitres: number;
  selectedWildlife: Array<{ wildlifeId: string; count: number }>;
  acceptedRecommendations: {
    substrateId: string | null;
    plantIds: Array<{ plantId: string; count: number }>;
    companionIds: Array<{ wildlifeId: string; count: number }>;
    featureIds: string[];
  };
  seed: number;
}

// ───────────────────────── Simulation state ─────────────────────────

export const SimulationStateSchema = z.object({
  simDays: z.number(),
  playing: z.boolean(),
  playbackSpeed: z.union([z.literal(1), z.literal(7), z.literal(30)]),
  rangeDays: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]),
});
export interface SimulationState {
  simDays: number;
  playing: boolean;
  playbackSpeed: 1 | 7 | 30;
  rangeDays: 7 | 30 | 90 | 365;
}

// ───────────────────────── Render snapshot (v1.0 §3) ─────────────────────────

export interface RenderSnapshot {
  environment: EnvironmentType;
  season: Season;
  seasonBlend: number;
  waterTintHex: string;
  plants: Array<{ plantId: string; x: number; growth01: number; instanceSeed: number }>;
  wildlife: Array<{
    wildlifeId: string;
    count: number;
    activity: 'active' | 'dormant' | 'breeding' | 'absent';
  }>;
  substrateId: string | null;
  featureIds: string[];
  simDays: number;
}

export const RenderSnapshotSchema = z.object({
  environment: EnvironmentTypeSchema,
  season: SeasonSchema,
  seasonBlend: z.number(),
  waterTintHex: z.string(),
  plants: z.array(
    z.object({
      plantId: z.string(),
      x: z.number(),
      growth01: z.number(),
      instanceSeed: z.number(),
    }),
  ),
  wildlife: z.array(
    z.object({
      wildlifeId: z.string(),
      count: z.number(),
      activity: z.enum(['active', 'dormant', 'breeding', 'absent']),
    }),
  ),
  substrateId: z.string().nullable(),
  featureIds: z.array(z.string()),
  simDays: z.number(),
});
