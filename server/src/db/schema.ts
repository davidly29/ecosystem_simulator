import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  smallint,
  integer,
  numeric,
  index,
  customType,
} from 'drizzle-orm/pg-core';
import type { EcosystemConfig } from '@ecotank/shared';
import { RAG } from '../config';

/**
 * Drizzle schema (spec §2.5). The catalogue is NOT in the database — it is
 * versioned reference data shipped from `shared/catalogue`. Only user-owned and
 * operational data is relational.
 */

/** pgvector column type for RAG embeddings (§5.4). */
const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return `vector(${RAG.embedDim})`;
  },
  toDriver(value: number[]): string {
    return `[${value.join(',')}]`;
  },
  fromDriver(value: string): number[] {
    return value
      .replace(/^\[|\]$/g, '')
      .split(',')
      .map(Number);
  },
});

// ── designs: a saved ecosystem ──
export const designs = pgTable(
  'designs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: uuid('device_id').notNull(),
    name: text('name').notNull(),
    config: jsonb('config').$type<EcosystemConfig>().notNull(),
    catalogueV: text('catalogue_v').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byDevice: index('designs_device_id_idx').on(t.deviceId) }),
);

// ── ai_feedback: thumbs on AI output (§5.6) ──
export const aiFeedback = pgTable('ai_feedback', {
  id: uuid('id').primaryKey().defaultRandom(),
  deviceId: uuid('device_id').notNull(),
  feature: text('feature').notNull(),
  rating: smallint('rating').notNull(),
  reason: text('reason'),
  requestHash: text('request_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── ai_usage: per-call cost accounting for the dashboard (§5.2) ──
export const aiUsage = pgTable(
  'ai_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceId: uuid('device_id').notNull(),
    feature: text('feature').notNull(),
    inputTokens: integer('input_tokens').notNull(),
    outputTokens: integer('output_tokens').notNull(),
    costEur: numeric('cost_eur', { precision: 10, scale: 5 }).notNull(),
    latencyMs: integer('latency_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ byCreated: index('ai_usage_created_at_idx').on(t.createdAt) }),
);

// ── care_guide_chunks: the RAG corpus for the Ecologist (§5.4) ──
export const careGuideChunks = pgTable('care_guide_chunks', {
  id: uuid('id').primaryKey().defaultRandom(),
  sourceId: text('source_id').notNull(),
  title: text('title').notNull(),
  url: text('url'),
  chunk: text('chunk').notNull(),
  embedding: vector('embedding').notNull(),
});

export type DesignRow = typeof designs.$inferSelect;
export type CareGuideChunkRow = typeof careGuideChunks.$inferSelect;
