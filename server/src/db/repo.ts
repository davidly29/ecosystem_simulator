import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { EcosystemConfig } from '@ecotank/shared';
import { getDb } from './client';
import { designs, aiFeedback, aiUsage, careGuideChunks, type DesignRow } from './schema';
import { hasDb } from '../env';

// ───────────────────────── Repository contract ─────────────────────────

export interface SavedDesign {
  id: string;
  name: string;
  config: EcosystemConfig;
  catalogueV: string;
  createdAt: string;
  updatedAt: string;
}

export interface UsageRecord {
  feature: string;
  inputTokens: number;
  outputTokens: number;
  costEur: number;
  latencyMs: number;
}

export interface RetrievedChunk {
  sourceId: string;
  title: string;
  url: string | null;
  chunk: string;
  similarity: number;
}

export interface Repo {
  listDesigns(deviceId: string): Promise<SavedDesign[]>;
  getDesign(deviceId: string, id: string): Promise<SavedDesign | null>;
  createDesign(
    deviceId: string,
    input: { name: string; config: EcosystemConfig; catalogueV: string },
  ): Promise<SavedDesign>;
  updateDesign(
    deviceId: string,
    id: string,
    input: { name?: string; config?: EcosystemConfig },
  ): Promise<SavedDesign | null>;
  deleteDesign(deviceId: string, id: string): Promise<boolean>;

  saveFeedback(
    deviceId: string,
    input: { feature: string; rating: number; reason?: string; requestHash: string },
  ): Promise<void>;

  recordUsage(deviceId: string, input: UsageRecord): Promise<void>;
  countUsageSince(deviceId: string, since: Date): Promise<number>;

  searchChunks(embedding: number[], topK: number, floor: number): Promise<RetrievedChunk[]>;
  insertChunks(
    rows: Array<{ sourceId: string; title: string; url: string | null; chunk: string; embedding: number[] }>,
  ): Promise<void>;
}

// ───────────────────────── Postgres implementation ─────────────────────────

function toSaved(r: DesignRow): SavedDesign {
  return {
    id: r.id,
    name: r.name,
    config: r.config,
    catalogueV: r.catalogueV,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

class PgRepo implements Repo {
  private db = getDb()!;

  async listDesigns(deviceId: string): Promise<SavedDesign[]> {
    const rows = await this.db
      .select()
      .from(designs)
      .where(eq(designs.deviceId, deviceId))
      .orderBy(desc(designs.updatedAt));
    return rows.map(toSaved);
  }

  async getDesign(deviceId: string, id: string): Promise<SavedDesign | null> {
    const rows = await this.db
      .select()
      .from(designs)
      .where(and(eq(designs.deviceId, deviceId), eq(designs.id, id)))
      .limit(1);
    return rows[0] ? toSaved(rows[0]) : null;
  }

  async createDesign(
    deviceId: string,
    input: { name: string; config: EcosystemConfig; catalogueV: string },
  ): Promise<SavedDesign> {
    const rows = await this.db
      .insert(designs)
      .values({ deviceId, name: input.name, config: input.config, catalogueV: input.catalogueV })
      .returning();
    return toSaved(rows[0]!);
  }

  async updateDesign(
    deviceId: string,
    id: string,
    input: { name?: string; config?: EcosystemConfig },
  ): Promise<SavedDesign | null> {
    const rows = await this.db
      .update(designs)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.config !== undefined ? { config: input.config } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(designs.deviceId, deviceId), eq(designs.id, id)))
      .returning();
    return rows[0] ? toSaved(rows[0]) : null;
  }

  async deleteDesign(deviceId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(designs)
      .where(and(eq(designs.deviceId, deviceId), eq(designs.id, id)))
      .returning({ id: designs.id });
    return rows.length > 0;
  }

  async saveFeedback(
    deviceId: string,
    input: { feature: string; rating: number; reason?: string; requestHash: string },
  ): Promise<void> {
    await this.db.insert(aiFeedback).values({
      deviceId,
      feature: input.feature,
      rating: input.rating,
      reason: input.reason ?? null,
      requestHash: input.requestHash,
    });
  }

  async recordUsage(deviceId: string, input: UsageRecord): Promise<void> {
    await this.db.insert(aiUsage).values({
      deviceId,
      feature: input.feature,
      inputTokens: input.inputTokens,
      outputTokens: input.outputTokens,
      costEur: input.costEur.toFixed(5),
      latencyMs: input.latencyMs,
    });
  }

  async countUsageSince(deviceId: string, since: Date): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(aiUsage)
      .where(and(eq(aiUsage.deviceId, deviceId), gte(aiUsage.createdAt, since)));
    return rows[0]?.n ?? 0;
  }

  async searchChunks(embedding: number[], topK: number, floor: number): Promise<RetrievedChunk[]> {
    const vec = `[${embedding.join(',')}]`;
    // pgvector cosine distance operator <=>; similarity = 1 - distance.
    const rows = await this.db
      .select({
        sourceId: careGuideChunks.sourceId,
        title: careGuideChunks.title,
        url: careGuideChunks.url,
        chunk: careGuideChunks.chunk,
        distance: sql<number>`${careGuideChunks.embedding} <=> ${vec}::vector`,
      })
      .from(careGuideChunks)
      .orderBy(sql`${careGuideChunks.embedding} <=> ${vec}::vector`)
      .limit(topK);
    return rows
      .map((r) => ({
        sourceId: r.sourceId,
        title: r.title,
        url: r.url,
        chunk: r.chunk,
        similarity: 1 - Number(r.distance),
      }))
      .filter((r) => r.similarity >= floor);
  }

  async insertChunks(
    rows: Array<{ sourceId: string; title: string; url: string | null; chunk: string; embedding: number[] }>,
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(careGuideChunks).values(rows);
  }
}

// ───────────────────────── In-memory implementation ─────────────────────────
// Lets the server boot and tests run with no Postgres (graceful, §4.4). RAG
// search returns nothing (no corpus) → the Ecologist says it has no grounded
// answer, exactly the floor behaviour (§5.4).

class MemRepo implements Repo {
  private designs = new Map<string, DesignRow & { config: EcosystemConfig }>();
  private usage: Array<{ deviceId: string; at: number }> = [];

  async listDesigns(deviceId: string): Promise<SavedDesign[]> {
    return [...this.designs.values()]
      .filter((d) => d.deviceId === deviceId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map(toSaved);
  }
  async getDesign(deviceId: string, id: string): Promise<SavedDesign | null> {
    const d = this.designs.get(id);
    return d && d.deviceId === deviceId ? toSaved(d) : null;
  }
  async createDesign(
    deviceId: string,
    input: { name: string; config: EcosystemConfig; catalogueV: string },
  ): Promise<SavedDesign> {
    const now = new Date();
    const row = {
      id: randomUUID(),
      deviceId,
      name: input.name,
      config: input.config,
      catalogueV: input.catalogueV,
      createdAt: now,
      updatedAt: now,
    } as DesignRow & { config: EcosystemConfig };
    this.designs.set(row.id, row);
    return toSaved(row);
  }
  async updateDesign(
    deviceId: string,
    id: string,
    input: { name?: string; config?: EcosystemConfig },
  ): Promise<SavedDesign | null> {
    const d = this.designs.get(id);
    if (!d || d.deviceId !== deviceId) return null;
    if (input.name !== undefined) d.name = input.name;
    if (input.config !== undefined) d.config = input.config;
    d.updatedAt = new Date();
    return toSaved(d);
  }
  async deleteDesign(deviceId: string, id: string): Promise<boolean> {
    const d = this.designs.get(id);
    if (!d || d.deviceId !== deviceId) return false;
    return this.designs.delete(id);
  }
  async saveFeedback(): Promise<void> {
    /* dropped in memory mode */
  }
  async recordUsage(deviceId: string): Promise<void> {
    this.usage.push({ deviceId, at: Date.now() });
  }
  async countUsageSince(deviceId: string, since: Date): Promise<number> {
    return this.usage.filter((u) => u.deviceId === deviceId && u.at >= since.getTime()).length;
  }
  async searchChunks(): Promise<RetrievedChunk[]> {
    return [];
  }
  async insertChunks(): Promise<void> {
    /* no corpus in memory mode */
  }
}

let _repo: Repo | null = null;
export function getRepo(): Repo {
  if (_repo) return _repo;
  _repo = hasDb ? new PgRepo() : new MemRepo();
  return _repo;
}
