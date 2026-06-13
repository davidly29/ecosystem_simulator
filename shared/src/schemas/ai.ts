import { z } from 'zod';
import { EcosystemConfigSchema } from './ecosystem';
import { DesignBriefSchema } from './design-brief';
import { RecommendationSetSchema } from './recommendation';
import { CitationSchema } from './fitness';

// ───────────────────────── AI plumbing (Addendum §A6) ─────────────────────────

export type AISchemaName = 'design-brief' | 'what-if';

export interface AIRequest {
  task: 'brief-intake' | 'narrate' | 'ecologist' | 'repair-phrasing';
  system: string;
  user: string;
  jsonSchemaName?: AISchemaName;
  temperature?: number;
}

export type AIFailReason =
  | 'no-key'
  | 'network'
  | 'timeout'
  | 'invalid-json'
  | 'grounding-failed'
  | 'disabled'
  | 'rate-capped';

export type AIResult =
  | { ok: true; json?: unknown; text?: string; latencyMs: number }
  | { ok: false; reason: AIFailReason; latencyMs: number };

/** Dev/audit entry recorded for every grounding-gate action (§A6.4). */
export interface AIAuditEntry {
  ts: number;
  task: string;
  hash: string;
  latencyMs: number;
  repairs: number;
  verdict: 'ok' | AIFailReason;
  note?: string;
}

// ───────────────────────── Wire: POST /api/ai/brief (F2) ─────────────────────────

export const BriefRequestSchema = z.object({
  text: z.string().min(1).max(2000),
  environment: z.enum(['pond', 'tank']).optional(),
});
export type BriefRequest = z.infer<typeof BriefRequestSchema>;

export const BriefResponseSchema = z.object({
  brief: DesignBriefSchema,
  repairs: z.number().int(),
});
export type BriefResponse = z.infer<typeof BriefResponseSchema>;

// ───────────────────────── Wire: POST /api/ai/narrate (F3, SSE) ─────────────────────────

export const NarrateRequestSchema = z.object({
  config: EcosystemConfigSchema,
  recommendations: RecommendationSetSchema,
  group: z.enum(['substrate', 'plants', 'companions', 'features', 'overview']),
});
export type NarrateRequest = z.infer<typeof NarrateRequestSchema>;

// ───────────────────────── Wire: POST /api/ai/ecologist (F4, SSE) ─────────────────────────

export const EcologistRequestSchema = z.object({
  config: EcosystemConfigSchema,
  question: z.string().min(1).max(1000),
  simDays: z.number().optional(),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string() }))
    .max(12)
    .default([]),
});
export type EcologistRequest = z.infer<typeof EcologistRequestSchema>;

/** SSE event payloads streamed from F3/F4 endpoints. */
export const AIStreamEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('status'), status: z.enum(['thinking', 'retrieving', 'streaming']) }),
  z.object({ type: z.literal('token'), text: z.string() }),
  z.object({ type: z.literal('citations'), citations: z.array(CitationSchema) }),
  z.object({
    type: z.literal('whatif'),
    deltaDescription: z.string(),
    fitnessBefore: z.number(),
    fitnessAfter: z.number(),
    conflicts: z.number().int(),
  }),
  z.object({ type: z.literal('done'), requestHash: z.string() }),
  z.object({ type: z.literal('error'), reason: z.string() }),
]);
export type AIStreamEvent = z.infer<typeof AIStreamEventSchema>;

// ───────────────────────── Wire: feedback (§5.6) ─────────────────────────

export const FeedbackRequestSchema = z.object({
  feature: z.enum(['narrate', 'ecologist', 'brief-intake']),
  rating: z.union([z.literal(1), z.literal(-1)]),
  reason: z.enum(['inaccurate', 'unclear', 'unhelpful', 'wrong-species']).optional(),
  reasonText: z.string().max(500).optional(),
  requestHash: z.string(),
});
export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;

// ───────────────────────── Wire: designs (§2.5) ─────────────────────────

export const SaveDesignRequestSchema = z.object({
  name: z.string().min(1).max(120),
  config: EcosystemConfigSchema,
  catalogueV: z.string(),
});
export type SaveDesignRequest = z.infer<typeof SaveDesignRequestSchema>;

export const DesignRecordSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  config: EcosystemConfigSchema,
  catalogueV: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DesignRecord = z.infer<typeof DesignRecordSchema>;

// ───────────────────────── Wire: session (§2.4) ─────────────────────────

export const SessionResponseSchema = z.object({
  token: z.string(),
  expiresAt: z.string(),
});
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

// ───────────────────────── Wire: RUM (§3.1) ─────────────────────────

export const RumEventSchema = z.object({
  metric: z.enum(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']),
  value: z.number(),
  rating: z.enum(['good', 'needs-improvement', 'poor']).optional(),
  route: z.string().max(120),
  navigationType: z.string().max(40).optional(),
});
export type RumEvent = z.infer<typeof RumEventSchema>;
