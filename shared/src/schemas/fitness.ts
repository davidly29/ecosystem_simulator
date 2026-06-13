import { z } from 'zod';
import { EcosystemConfigSchema, type EcosystemConfig } from './ecosystem';
import { RecommendationSetSchema, ConflictReportSchema, type RecommendationSet, type ConflictReport } from './recommendation';

// ───────────────────────── Fitness (Addendum §A5) ─────────────────────────

export const FitnessAxesSchema = z.object({
  viability: z.number(),
  waterStability: z.number(),
  nutrientLoop: z.number(),
  biodiversity: z.number(),
  aesthetic: z.number(),
  effort: z.number(),
});
export interface FitnessAxes {
  viability: number;
  waterStability: number;
  nutrientLoop: number;
  biodiversity: number;
  aesthetic: number;
  effort: number;
}

export const FitnessReportSchema = z.object({
  total: z.number(),
  axes: FitnessAxesSchema,
  intentionWeights: z.record(z.string(), z.number()),
});
export interface FitnessReport {
  total: number;
  axes: FitnessAxes;
  intentionWeights: Record<keyof FitnessAxes, number>;
}

export const EcosystemCandidateSchema = z.object({
  id: z.string(),
  config: EcosystemConfigSchema,
  fitness: FitnessReportSchema,
  recommendations: RecommendationSetSchema,
  headline: z.string(),
  tradeoffs: z.array(z.string()),
});
export interface EcosystemCandidate {
  id: string;
  config: EcosystemConfig;
  fitness: FitnessReport;
  recommendations: RecommendationSet;
  headline: string;
  tradeoffs: string[];
}

// ───────────────────────── Conflict repair (F5) ─────────────────────────

export const RepairPlanSchema = z.object({
  id: z.string(),
  kind: z.enum(['remove', 'substitute', 'raise-count']),
  description: z.string(),
  config: EcosystemConfigSchema,
  fitnessBefore: z.number(),
  fitnessAfter: z.number(),
});
export interface RepairPlan {
  id: string;
  kind: 'remove' | 'substitute' | 'raise-count';
  description: string;
  config: EcosystemConfig;
  fitnessBefore: number;
  fitnessAfter: number;
}

// ───────────────────────── Ecologist what-if (F4) ─────────────────────────

export const EcologistWhatIfSchema = z.object({
  deltaDescription: z.string(),
  resultingConflicts: z.array(ConflictReportSchema),
  fitnessBefore: z.number(),
  fitnessAfter: z.number(),
});
export interface EcologistTurn {
  role: 'user' | 'assistant';
  text: string;
  whatIf?: {
    deltaDescription: string;
    resultingConflicts: ConflictReport[];
    fitnessBefore: number;
    fitnessAfter: number;
  };
  citations?: Citation[];
}

// ───────────────────────── RAG citations (§5.4) ─────────────────────────

export const CitationSchema = z.object({
  n: z.number().int(),
  sourceId: z.string(),
  title: z.string(),
  url: z.string().nullable(),
  snippet: z.string(),
});
export interface Citation {
  n: number;
  sourceId: string;
  title: string;
  url: string | null;
  snippet: string;
}
