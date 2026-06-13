-- OPTIONAL: RAG corpus for the Ecologist (spec §5.4). This is the ONLY part of
-- the system that needs the pgvector extension and a second paid embeddings
-- provider (Voyage). It is intentionally NOT in meta/_journal.json, so the core
-- `npm run db:migrate` never requires pgvector.
--
-- Enable RAG only if you want sourced factual Q&A (vs engine-grounded what-if):
--   psql "$DATABASE_URL" -f server/drizzle/0001_rag.sql
--   npm run rag:ingest --workspace server   # needs VOYAGE_API_KEY
--
-- Without it, the Ecologist still answers what-if questions (engine-grounded,
-- free) and simply says it has no sourced answer for open factual ones.
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "care_guide_chunks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_id" text NOT NULL,
  "title" text NOT NULL,
  "url" text,
  "chunk" text NOT NULL,
  "embedding" vector(1024) NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "care_guide_chunks_embedding_hnsw"
  ON "care_guide_chunks" USING hnsw ("embedding" vector_cosine_ops);
