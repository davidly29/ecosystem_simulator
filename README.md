# EcoTank — Pond & Aquarium Ecosystem Designer (v2.0)

Pick what you care about, and EcoTank designs a viable, self-sustaining aquatic
ecosystem for you, shows you *why* it works, and lets you watch it evolve across
a simulated year before you spend a penny.

Built to **`ecotank-production-spec.md`** (v2.0), which supersedes the
infrastructure of v1.0 (`ecosystem-simulator-spec.md`) + Addendum A
(`ecosystem-simulator-spec-addendum-ai.md`) while keeping their domain model,
recommendation engine, canvas renderer, and AI feature set (F1–F5) intact.

## Two ways to run

EcoTank is **lightweight and intelligent by default, with paid AI as a true
opt-in.** All the actual intelligence — the auto-designer, fitness scoring,
beam-search optimiser, conflict detection, repair, and the year-long simulation —
is **deterministic and runs entirely in the browser**. No key, no backend, no
network.

| Mode | What you get | Needs |
|---|---|---|
| **Lightweight** (default) | The full product: pick → design-for-me → recommendations → simulate. 100% offline, free, private. | nothing — a static site |
| **Full** (opt-in) | + natural-language brief intake, prose narration, Ask-the-Ecologist chat, saved designs | `VITE_BACKEND=1` + the server + an Anthropic key |

The backend exists **only to govern the optional paid AI** (proxy the Anthropic
key so it never reaches the browser, rate-limit, account for cost) and to persist
saved designs. Turn it off and nothing is lost but the LLM polish. Even in Full
mode, AI is opt-in per session — the header toggle defaults off, and the
recommendation engine never calls a model regardless. **Anthropic is the only
paid dependency for AI; RAG (Voyage embeddings) is a separate optional add-on
(`server/drizzle/0001_rag.sql`) and is never required** — without it the Ecologist
still answers engine-grounded "what-if" questions for free.

## Monorepo layout (npm workspaces)

```
shared/   @ecotank/shared — Zod schemas (single source of truth for every wire
          type) + versioned catalogue + the PURE deterministic core (engine, sim).
          Imported by BOTH client and server so the optimiser (client Web Worker)
          and what-if (server) run the identical engine.
client/   React 18 + TS + Vite. features/* (one folder per screen) · ui/ design-
          system primitives · app/ (TanStack Router + providers) · lib/ (api,
          rum, ai) · render/ (imperative Canvas) · styles/ (tokens).
server/   Node 20 + Fastify. routes/ · ai/ (proxy, grounding, prompts, rag) ·
          db/ (Drizzle + Postgres/pgvector) · middleware/ (authz, rate-limit,
          security, sanitise) · lib/.
```

## Stack

- **Client** — React 18, TypeScript (strict, `noUncheckedIndexedAccess`), Vite 5,
  **TanStack Router** (typed routes) + **TanStack Query**, **Zustand** (cross-cutting
  sim state), **Tailwind** consuming build-generated CSS-variable design tokens,
  Radix primitives, raw Canvas 2D (procedural sprites — zero image assets).
- **Server** (Full mode only) — Fastify 5, Drizzle ORM, Postgres 16,
  `@anthropic-ai/sdk` (server-only), `jsonwebtoken`, `pino`. Bundled with esbuild
  for a self-contained `dist/index.js`. **pgvector is only needed if you opt into
  RAG** (`0001_rag.sql`); the core schema runs on plain Postgres.
- **Shared** — Zod. `z.infer` types are used by both ends; type drift is impossible.

## Run

```bash
npm install
npm run build --workspace shared      # build once; client/server resolve it
```

**Lightweight (default)** — a static, key-less, fully-intelligent app:

```bash
npm run dev                           # http://localhost:5173  (no backend, no /api calls)
npm run build:client                  # → client/dist  (deploy anywhere static)
```

**Full (opt-in)** — adds the optional AI + saved-designs layer:

```bash
cp client/.env.example client/.env.local   # set VITE_BACKEND=1
cp server/.env.example server/.env         # set ANTHROPIC_API_KEY (and DATABASE_URL)
npm run dev          # client (Full)
npm run dev:server   # Fastify on :8787

npm run build        # shared → client → server
npm test             # vitest: engine, sim, schemas, grounding, tokens
```

Graceful at every level: **no `VITE_BACKEND`** → the client never calls `/api`.
**Backend up but no `ANTHROPIC_API_KEY`** → AI endpoints return a clean 503 and the
client shows an "offline mode" pill. **No `DATABASE_URL`** → the server uses an
in-memory repository, so it boots and CI runs without Postgres. **No
`VOYAGE_API_KEY` / RAG migration** → the Ecologist answers what-if questions only.

### Dev surfaces

- `?gallery=1` — sprite QA (every species/plant/feature at three growth stages).
- `?optbench=1` — optimiser benchmark across all 6 environment×intention pairs.
- AI audit panel (bottom-left, dev only) — logs every grounding-gate action.

## The intelligence layer (spec §5)

**AI proposes, the engine disposes.** Two tiers:

- **Tier 1 (deterministic, always on):** `engine/fitness` scores a config on six
  axes; `engine/optimizer` runs a seeded beam search — in a **Web Worker** to
  protect INP — to produce three diverse, conflict-free, fitness-ranked candidate
  ecosystems; `engine/repair` computes minimal-edit fixes. No network.
- **Tier 2 (LLM, optional, server-proxied):** F2 brief intake (free text →
  constraint chips, forced tool-use), F3 streamed narration, F4 **Ask the
  Ecologist** (RAG over a curated care corpus + an agentic `run_what_if` loop the
  engine answers), F5 repair phrasing.

Every model response passes a **grounding gate**: Zod-validated, every id checked
against the catalogue, one repair round-trip on unknown ids, then any remaining
unknowns dropped to `unparsed`. The model can never name a species outside the
seed catalogue, and prompt injection can't escape the schema. RAG is used for
exactly one feature where it fits (open-ended Q&A) — recommendations use
closed-world catalogue injection + engine verification, not RAG.

## Engineering standards (CI gates, spec §3)

`.github/workflows/ci.yml` blocks promotion on any failure:

| Gate | Tool | Standard |
|---|---|---|
| lint + types | ESLint + `tsc --noEmit` (strict) | §2.7 |
| unit | Vitest — engine/sim/schemas/grounding/tokens | §3.4 |
| bundle budget | `size-limit` | ≤ 400 KB gz / interactive route (§3.1) |
| a11y | Playwright + `axe-core` | zero WCAG 2.2 AA violations (§3.2) |
| perf | Lighthouse CI | LCP ≤ 2.5s · INP ≤ 200ms · CLS ≤ 0.1 (§3.1) |
| e2e | Playwright (Chromium + WebKit, mobile) | deterministic happy path (§3.4) |

Security (§3.3): device-token authz (JWT, default-deny, deviceId only from the
verified token server-side), per-feature rate limits + cost caps, helmet/CSP/HSTS,
Zod at every boundary, parameterised queries, PII masking, the grounding gate as
the injection backstop, and **no AI key in the browser**.

## Deploy

- **Frontend** → Cloudflare Pages (static SPA + edge CDN). CSP/HSTS in
  `client/public/_headers`.
- **Backend** → Fly.io (`server/Dockerfile`, `server/fly.toml`); secrets via
  `fly secrets set`. Postgres on Neon; migrations are reviewed SQL
  (`server/drizzle/`), applied with `npm run db:migrate`. RAG corpus is ingested
  with `npm run rag:ingest`.

See **`ARCHITECTURE.md`** for the dependency rules and module map.
