# EcoTank Architecture (v2.0)

A map of the monorepo and the dependency rules that keep it honest. See
`ecotank-production-spec.md` for the authoritative blueprint.

## Three packages

```
shared ──────────────┐ (imported by both)
  schemas/   Zod, the single source of truth for every wire type
  catalogue/ versioned reference data (24 wildlife · 17 plants · 6 substrates · 8 features)
  engine/    PURE: ranges, bioload, conflicts, scoring, recommend, fitness, optimizer, repair
  sim/       PURE: rng, clock (seasons), growth (logistic), ecosystemSnapshot, easing
        │                                  │
        ▼                                  ▼
   client                              server
     app/      router + providers        routes/     session, designs, feedback, ai, rum, catalogue, health
     features/ one folder per screen     ai/         client(SDK), proxy, ground, prompts/, rag/, whatif, cost
     ui/       Radix-based primitives     db/         drizzle schema, client, repo (pg + in-memory fallback)
     lib/      api, ai (SSE), rum, query  middleware/ authz, rateLimit, security, sanitize
     render/   imperative Canvas 2D       lib/        jwt, logger, sse, hash
     sim state Zustand (config/sim/ai)    app.ts/index.ts bootstrap
```

## Why the engine lives in `shared`

The spec requires the optimiser to run in a client **Web Worker** (§2.3) *and* the
F4 what-if to run `detectConflicts` + `fitness` on the **server** (§5.3), and it
mandates one deterministic engine (§3.4). So the pure engine + sim live in
`shared` and both ends import them via `@ecotank/shared`. (This is the one
deliberate departure from the spec's illustrative `client/src/engine` tree — it's
required to satisfy §5.3 without duplicating the engine.)

## Dependency rules

- `shared/` imports nothing outside itself (and `zod`). `engine`/`sim` import only
  `../core` (schemas + catalogue) — never each other's parents, never `client`,
  `server`, `render`, or `react`. No import cycle: `core.ts` re-exports schemas +
  catalogue only, and `index.ts` adds engine + sim on top.
- `server/ai/` is the **only** place with a model key or the Anthropic SDK. The
  engine never imports `ai/`. The browser never sees the key.
- `client/` may import everything in `shared`; nothing imports `client`.
- The renderer consumes exactly one contract: `ecosystemSnapshot`.

## Request lifecycle (AI)

1. Client `lib/ai` → `POST /api/ai/*` with the device-token Bearer header.
2. `middleware/authz` re-derives `deviceId` from the verified JWT (default-deny);
   `middleware/rateLimit` applies the per-feature token bucket + daily cap.
3. `routes/ai` builds the prompt from token-capped digests, calls Anthropic
   (key from env), runs the **grounding gate**, records `ai_usage` (cost), and
   streams `AIStreamEvent`s back over SSE.
4. The client renders tokens/citations/what-if; a failure degrades to Tier-1.

## Build & resolution

- `shared` builds to `dist/` (tsc, declarations). Client (Vite) and server
  (typecheck) resolve `@ecotank/shared` to **source** via a path alias for fast
  dev; the server **bundle** (esbuild) inlines shared source and externalises npm
  deps into a self-contained `dist/index.js`.
- Design tokens: `styles/tokens.ts` → `scripts/gen-tokens.mjs` → `tokens.css`
  (RGB-channel CSS vars) → Tailwind `theme.extend`. A unit test runs WCAG
  contrast maths over the pairings actually used.
