-- EcoTank CORE schema (spec §2.5). Forward-only, reviewed SQL. Deliberately has
-- NO pgvector dependency — the lightweight deploy (saved designs + feedback +
-- usage) runs on plain Postgres. RAG is a separate, optional migration (0001).
CREATE EXTENSION IF NOT EXISTS pgcrypto;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "designs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "device_id" uuid NOT NULL,
  "name" text NOT NULL,
  "config" jsonb NOT NULL,
  "catalogue_v" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "designs_device_id_idx" ON "designs" ("device_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_feedback" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "device_id" uuid NOT NULL,
  "feature" text NOT NULL,
  "rating" smallint NOT NULL,
  "reason" text,
  "request_hash" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_usage" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "device_id" uuid NOT NULL,
  "feature" text NOT NULL,
  "input_tokens" integer NOT NULL,
  "output_tokens" integer NOT NULL,
  "cost_eur" numeric(10, 5) NOT NULL,
  "latency_ms" integer NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_usage_created_at_idx" ON "ai_usage" ("created_at");
