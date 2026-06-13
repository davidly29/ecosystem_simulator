import { z } from 'zod';
import {
  EnvironmentTypeSchema,
  IntentionSchema,
  WildlifeCategorySchema,
  type EnvironmentType,
  type Intention,
  type WildlifeCategory,
} from './primitives';

/**
 * Structured constraints extracted from a free-text brief (Addendum §A4 / spec §2.6).
 * This is the ONLY thing the LLM produces for F1/F2; it is also the F2 tool input_schema.
 * `mustIncludePlantIds` is a superset field carried from v1.0 (used by the optimiser).
 */
export const DesignBriefSchema = z.object({
  environment: EnvironmentTypeSchema.optional(),
  intention: IntentionSchema.optional(),
  volumeLitres: z.number().int().min(50).max(20000).optional(),
  mustIncludeWildlifeIds: z.array(z.string()).default([]),
  mustExcludeWildlifeIds: z.array(z.string()).default([]),
  mustIncludePlantIds: z.array(z.string()).default([]),
  preferences: z.object({
    maintenanceEffort: z.enum(['minimal', 'moderate', 'enthusiast']).optional(),
    visualStyle: z.enum(['wild', 'manicured', 'colourful', 'minimalist']).optional(),
    biodiversityFocus: z.array(WildlifeCategorySchema).default([]),
    childSafe: z.boolean().optional(),
  }),
  unparsed: z.array(z.string()).default([]),
});

export interface DesignBrief {
  environment?: EnvironmentType;
  intention?: Intention;
  volumeLitres?: number;
  mustIncludeWildlifeIds?: string[];
  mustExcludeWildlifeIds?: string[];
  mustIncludePlantIds?: string[];
  preferences: {
    maintenanceEffort?: 'minimal' | 'moderate' | 'enthusiast';
    visualStyle?: 'wild' | 'manicured' | 'colourful' | 'minimalist';
    biodiversityFocus?: WildlifeCategory[];
    childSafe?: boolean;
  };
  unparsed: string[];
}
