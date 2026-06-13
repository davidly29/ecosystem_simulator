import { z } from 'zod';
import { RangeSchema, SeveritySchema, type Range, type Severity } from './primitives';

// ───────────────────────── Conflicts ─────────────────────────

export const ConflictReportSchema = z.object({
  kind: z.enum(['predation', 'water-incompatible', 'depth', 'environment', 'group-size', 'bioload']),
  wildlifeIds: z.array(z.string()),
  message: z.string(),
  resolution: z.string(),
});
export interface ConflictReport {
  kind: 'predation' | 'water-incompatible' | 'depth' | 'environment' | 'group-size' | 'bioload';
  wildlifeIds: string[];
  message: string;
  resolution: string;
}

// ───────────────────────── Recommendation items ─────────────────────────

export const RecommendationItemSchema = z.object({
  targetId: z.string(),
  count: z.number().optional(),
  severity: SeveritySchema,
  score: z.number(),
  reasons: z.array(z.string()),
});
export interface RecommendationItem<T extends string = string> {
  targetId: T;
  count?: number;
  severity: Severity;
  score: number;
  reasons: string[];
}

export const RecommendationSetSchema = z.object({
  viable: z.boolean(),
  conflicts: z.array(ConflictReportSchema),
  waterTarget: z.object({
    ph: RangeSchema,
    tempC: RangeSchema,
    hardnessDGH: RangeSchema,
  }),
  substrate: z.array(RecommendationItemSchema),
  plants: z.array(RecommendationItemSchema),
  companions: z.array(RecommendationItemSchema),
  features: z.array(RecommendationItemSchema),
  maintenanceTips: z.array(z.string()),
});
export interface RecommendationSet {
  viable: boolean;
  conflicts: ConflictReport[];
  waterTarget: { ph: Range; tempC: Range; hardnessDGH: Range };
  substrate: RecommendationItem[];
  plants: RecommendationItem[];
  companions: RecommendationItem[];
  features: RecommendationItem[];
  maintenanceTips: string[];
}
