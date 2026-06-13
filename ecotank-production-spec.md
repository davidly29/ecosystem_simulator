# EcoTank — Production Engineering Specification (v2.0)

**Supersedes the deployment/architecture decisions in v1.0 and Addendum A. Retains their domain model, recommendation engine, canvas renderer, and AI feature set (F1–F5) wholesale.** Where this document and the earlier ones disagree on *infrastructure* (hosting, AI transport, persistence), this document wins. Where they agree on *domain logic* (entities, fitness function, optimiser, conflict detection, sprite rendering), the earlier specs remain the authoritative detail and are referenced rather than repeated.

### Why the architecture changed

v1.0 specced EcoTank as a static artifact calling the model API keylessly from the browser. That was correct for a prototype and wrong for a product. This brief requires server-enforced authorization, no third-party keys in the browser, rate limiting, cost control, and CI gates — none of which a key-less browser-only artifact can satisfy. v2.0 therefore introduces a thin backend whose entire reason to exist is: (1) proxy and govern AI calls, (2) persist user-saved designs and feedback, (3) serve the RAG corpus for the ecologist. Everything else stays client-side, because the simulation and recommendation engine are deterministic and need no server.

---

## 1. Product Definition

### 1.1 Problem statement

People who want a pond or aquarium overwhelmingly start from the wrong end — they buy fish they like, then discover too late that the fish are incompatible, the tank is too small, the plants die, and the water crashes. The expertise needed to design a *balanced* aquatic ecosystem (water chemistry envelopes, bioload, trophic roles, seasonal behaviour) is locked in forums and scattered care sheets. EcoTank inverts the process: pick what you care about, and the app designs a viable, self-sustaining ecosystem for you, shows you *why* it works, and lets you watch it evolve across a simulated year before you spend a penny.

### 1.2 Measurable success criteria

| Criterion | Target | How measured |
|---|---|---|
| A first-time user produces a viable (conflict-free) design | ≥ 80% of sessions reach Screen 5 with `viable === true` | funnel event analytics |
| Time to first viable design | median ≤ 3 min | timestamp from session start to first viable config |
| Auto-Designer adoption | ≥ 40% of designs originate from "Design it for me" | event source attribution |
| Recommendation trust | ≥ 70% thumbs-up rate on AI narrations & ecologist answers | structured feedback (§5.6) |
| Performance (75th pct, mobile) | LCP ≤ 2.5s · INP ≤ 200ms · CLS ≤ 0.1 | RUM (§3.1) |
| Accessibility | zero WCAG 2.2 AA violations on automated + manual audit of all 6 screens | axe-core CI gate + manual SR pass |
| AI cost per active user | ≤ €0.02 / session | cost dashboard (§5.2) |

### 1.3 Personas → jobs → flows

**Persona A — "First Pond" Fiona** (novice, mobile, garden pond). JTBD: *get a pond that won't die.* Flow: Environment(pond) → Intention(wildlife) → "Design it for me" → free-text "low effort, want frogs" → AutoDesign returns 3 candidates → picks one → Screen 4 review (everything pre-accepted) → Screen 5 watches a year pass → saves design.

**Persona B — "Aquascaper" Arun** (hobbyist, desktop, planted tank). JTBD: *optimise a build I half-have in my head.* Flow: Environment(tank) → Intention(aesthetic) → manual catalogue, hand-picks species → Screen 4, tweaks recommendations, asks Ecologist "will the hairgrass outcompete the moss?" → adjusts → saves & exports.

**Persona C — "Classroom" Priya** (educator, mixed devices, projector). JTBD: *demonstrate ecological balance to students.* Flow: builds a deliberately broken ecosystem (predator + prey) → uses the conflict banner and repair plans as a teaching moment → runs the time-lapse to show seasonal dormancy.

Each core JTBD maps to exactly one of the three flows above; all three converge on the same Screen 4/5 surface.

### 1.4 Explicitly out of scope for v1

| Out of scope | Why |
|---|---|
| User accounts / auth | Saved designs use an anonymous device-scoped token (§2.4); real accounts add OWASP surface and friction with no v1 payoff. Designed *for* later addition (token migrates to a user id). |
| Real-time collaboration / sharing galleries | No multi-user story in the core JTBD; would dominate backend complexity. |
| Native mobile apps | The PWA covers mobile; native is a distribution decision, not a product one, for v1. |
| 3D rendering | The brief and v1.0 both reject it; 2D side-view is the product's visual identity. |
| Real hardware/IoT tank integration | Out of domain; speculative. |
| Live LLM-driven recommendations | Deliberate: recommendations must be deterministic, fast, and offline-capable (§5.1). AI assists, never decides. |
| E-commerce / "buy this build" | Monetisation is post-v1; would pull in payments, inventory, PCI scope. |

---

## 2. Architecture

### 2.1 Stack decisions

| Concern | Choice | Justification |
|---|---|---|
| UI framework | **React 18 + TypeScript (strict)** | Brief default; strongest fit for the component-heavy wizard UI; the canvas escapes React via an imperative renderer (carried from v1.0 §5). |
| Build/dev | **Vite 5** | Instant HMR, native TS/ESM, trivial code-splitting. |
| Routing | **TanStack Router** (file-light, type-safe) | 6 routes with typed search params (sim state is shareable via URL — see §2.3); type-safe params beat React Router's stringly-typed ones for a sim we want to deep-link into. |
| Server state | **TanStack Query** | Only three things are fetched (saved designs, ecologist RAG answers, AI proxy responses); Query gives caching, retry, streaming integration, and request dedup for free. |
| Cross-cutting client state | **Zustand** (sliced: `config`, `simulation`, `aiPrefs`) | The simulation/canvas state is genuinely cross-cutting and read transiently by the rAF loop (v1.0 mandated this). Nothing else goes in global state. |
| Local state | `useState`/`useReducer` default | Catalogue selection UI, accordion open/closed, form fields — all local. |
| Forms | **React Hook Form + Zod resolver** | Only two forms exist (save-design, feedback); RHF + schema validation over per-field state, per brief. |
| Validation | **Zod** at every boundary | One schema set in `shared/` imported by both client and server (§2.6). |
| Styling | **Tailwind CSS + CSS custom properties** for tokens | Tokens as CSS vars (§4.1) are the single source of truth; Tailwind consumes them. No CSS-in-JS runtime cost. |
| Backend | **Node 20 + Fastify** | Minimal, fast, first-class streaming (SSE for token streaming), schema validation native. Chosen over Express (unmaintained-feeling, slower) and over Next API routes (we don't want Next's full framework for 5 endpoints). |
| AI SDK (server only) | **`@anthropic-ai/sdk`** | Server-side only; key never leaves the backend. |
| Database | **Postgres 16 (Neon, serverless) + `pgvector`** | Relational for designs/feedback/usage; `pgvector` keeps the RAG store *in the same database* — no separate Pinecone/Weaviate to operate or pay for at our corpus size (§5.4). |
| ORM | **Drizzle** | Type-safe, thin, SQL-first; migrations are plain SQL we can review. Chosen over Prisma to avoid its query-engine binary and heavier runtime. |
| Frontend hosting | **Cloudflare Pages** | Static SPA + edge CDN, free tier ample, automatic preview deploys per PR. |
| Backend hosting | **Fly.io** (single small VM, scale-to-2 for HA) | Containers, cheap, region near users (Dublin → `lhr`/`ams`), persistent connections for SSE which edge-function platforms handle awkwardly. |
| CI/CD | **GitHub Actions** | §2.7. |

**REST, not GraphQL.** The data model is a small fixed reference catalogue (shipped to the client, not queried) plus a handful of user-owned records. There is no deep, client-driven, nested-relationship query need — the thing GraphQL exists to solve. REST with ~6 endpoints is simpler to secure (per-route authz), cache (HTTP caching on the catalogue), and reason about. GraphQL would add a schema layer, resolver complexity, and query-depth/cost-limiting work for zero benefit here.

### 2.2 Feature-based folder structure

```
ecotank/
├── shared/                       # published as a workspace pkg, imported by client AND server
│   ├── schemas/                  # Zod schemas = single source of truth for all I/O types
│   │   ├── ecosystem.ts          #   EcosystemConfig, SimulationState (v1.0 §2)
│   │   ├── recommendation.ts     #   RecommendationSet, ConflictReport
│   │   ├── design-brief.ts       #   DesignBrief (Addendum §A4)
│   │   ├── ai.ts                 #   AIRequest/Result, EcologistTurn, citations
│   │   └── index.ts
│   └── catalogue/                # the seed data (wildlife/plants/substrates/features) — pure data, versioned
│
├── client/
│   ├── src/
│   │   ├── app/                  # router, providers, error boundary, layout shell
│   │   ├── features/
│   │   │   ├── environment/      # Screen 1 — components, hooks, __tests__
│   │   │   ├── intention/        # Screen 2 + BriefInput
│   │   │   ├── auto-design/      # Screen 2.5 — CandidateCard, useOptimiser, __tests__
│   │   │   ├── catalogue/        # Screen 3 — WildlifeCard, useSelection, bioload meter
│   │   │   ├── recommendations/  # Screen 4 — RecGroup, ConflictBanner, useRecommendations
│   │   │   ├── simulation/       # Screen 5 — CanvasHost, Timeline, useSimClock
│   │   │   ├── ecologist/        # F4 chat panel, useEcologist (streaming)
│   │   │   └── saved-designs/    # save/load, useSavedDesigns (TanStack Query)
│   │   ├── engine/               # PURE: fitness, optimizer, recommend, conflicts, repair (v1.0 §7 + Addendum §A5)
│   │   ├── sim/                  # PURE: clock, growth, snapshot, rng
│   │   ├── render/               # imperative Canvas renderer (v1.0 §5)
│   │   ├── ui/                   # design-system primitives (Button, Dialog, Slider…) — §4.2
│   │   ├── lib/                  # api client, query keys, analytics, rum
│   │   └── styles/               # tokens.css (generated from tokens.ts), tailwind config
│   └── ...
│
└── server/
    ├── src/
    │   ├── routes/               # designs.ts, feedback.ts, ai.ts (proxy), catalogue.ts, health.ts
    │   ├── ai/                   # proxy, prompt builders, grounding gate, rag/ (retrieve, embed, ingest)
    │   ├── db/                   # drizzle schema, migrations, client
    │   ├── middleware/           # authz (device token), rate-limit, security headers, input sanitise
    │   └── lib/                  # cost accounting, structured logger
    └── ...
```

Each `features/*` folder owns its components, hooks, local state, and `__tests__`. Engine/sim/render are *feature-agnostic* pure modules (the domain core) and live outside `features/` because three features consume them. This is the one deliberate exception to "every folder is a feature" — the simulation core is a shared library, not a feature.

### 2.3 Custom hooks (reused stateful logic)

| Hook | Owns | Used by |
|---|---|---|
| `useRecommendations(config)` | memoised `buildRecommendations()` call, recompute on config change | Screen 4, AutoDesign preview |
| `useOptimiser(brief, base)` | runs beam search in a **Web Worker** (keeps the 150ms search off the main thread → protects INP) | AutoDesign |
| `useSimClock()` | the two-clock model (v1.0 §6); exposes `simDays`, play/pause, scrub | Simulation |
| `useCanvasRenderer(ref)` | mounts/disposes the imperative `Renderer`, feeds it snapshots | CanvasHost |
| `useEcologist()` | streaming chat, citations, what-if tool loop, feedback | Ecologist panel |
| `useSelection()` | catalogue add/remove/count + live conflict + bioload | Catalogue |
| `useReducedMotion()` | wraps `prefers-reduced-motion`; gates ambient animation | renderer, motion |

Components stay composition-first: `<RecGroup>` takes children, not 15 props; primitives compose up to patterns (§4.2).

### 2.4 Authorization model (v1, no accounts)

On first load the client requests `POST /api/session` → server issues a **device token**: a short-lived (24h) signed JWT (HS256, server secret) carrying an opaque `deviceId` (random UUID, also set as a `Secure; HttpOnly; SameSite=Strict` refresh cookie). Saved designs, feedback, and AI usage are all scoped to `deviceId`. Every mutating/read-own route re-derives `deviceId` from the verified token **server-side** and filters by it — the client never sends a `deviceId` in the body, and the server never trusts one if it does. This is the v1 instantiation of "authorization on the server for every request." When real accounts arrive, `deviceId` records migrate to a `userId`.

### 2.5 Data layer & database schema

The **catalogue is not in the database.** It is versioned reference data in `shared/catalogue`, shipped to the client as a code-split chunk and served to the backend as an import. It changes only via deploy, benefits from HTTP/edge caching, and needs no query layer. Only *user-owned* and *operational* data is relational:

```sql
-- designs: a saved ecosystem
CREATE TABLE designs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id    uuid NOT NULL,
  name         text NOT NULL,
  config       jsonb NOT NULL,         -- EcosystemConfig, validated by Zod before insert
  catalogue_v  text NOT NULL,          -- catalogue version the config was built against
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON designs (device_id);

-- feedback: thumbs on AI output (§5.6)
CREATE TABLE ai_feedback (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id   uuid NOT NULL,
  feature     text NOT NULL,           -- 'narrate' | 'ecologist' | 'brief-intake'
  rating      smallint NOT NULL,       -- +1 / -1
  reason      text,                    -- optional structured reason code + free text
  request_hash text NOT NULL,          -- correlates to the exact prompt+context
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ai_usage: per-call cost accounting for the dashboard (§5.2)
CREATE TABLE ai_usage (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id     uuid NOT NULL,
  feature       text NOT NULL,
  input_tokens  integer NOT NULL,
  output_tokens integer NOT NULL,
  cost_eur      numeric(10,5) NOT NULL,
  latency_ms    integer NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON ai_usage (created_at);

-- care_guide_chunks: the RAG corpus for the Ecologist (§5.4)
CREATE TABLE care_guide_chunks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id   text NOT NULL,           -- citeable doc id, e.g. 'care:koi-overwintering'
  title       text NOT NULL,
  url         text,                    -- expandable source card target
  chunk       text NOT NULL,
  embedding   vector(1024) NOT NULL    -- Voyage/embed model; HNSW index below
);
CREATE INDEX ON care_guide_chunks USING hnsw (embedding vector_cosine_ops);
```

REST surface (all under `/api`, all JSON, all Zod-validated):

| Method | Route | Auth | Purpose |
|---|---|---|---|
| `POST` | `/session` | none | issue device token |
| `GET` | `/designs` | device | list own designs |
| `POST` | `/designs` | device | save (config re-validated server-side) |
| `GET/PUT/DELETE` | `/designs/:id` | device + ownership | CRUD own design |
| `POST` | `/ai/brief` | device + rate-limit | F2 brief intake (JSON tool-use) |
| `POST` | `/ai/narrate` | device + rate-limit | F3 narration (SSE stream) |
| `POST` | `/ai/ecologist` | device + rate-limit | F4 chat + RAG + what-if (SSE stream) |
| `POST` | `/feedback` | device | thumbs feedback |

### 2.6 Schema as single source of truth

Every type that crosses the wire is a Zod schema in `shared/schemas`, with `z.infer` types used by both ends. Client uses them in RHF resolvers and TanStack Query `select`; server uses them in Fastify route schemas. A type drift is impossible because there is one definition.

```ts
// shared/schemas/design-brief.ts  — used by F2 prompt's tool input_schema AND client validation
export const DesignBrief = z.object({
  environment: z.enum(['pond','tank']).optional(),
  intention: z.enum(['sustainability','wildlife','aesthetic']).optional(),
  volumeLitres: z.number().int().min(50).max(20000).optional(),
  mustIncludeWildlifeIds: z.array(z.string()).default([]),
  mustExcludeWildlifeIds: z.array(z.string()).default([]),
  preferences: z.object({
    maintenanceEffort: z.enum(['minimal','moderate','enthusiast']).optional(),
    visualStyle: z.enum(['wild','manicured','colourful','minimalist']).optional(),
    biodiversityFocus: z.array(z.enum(['fish','amphibian','invertebrate','bird'])).default([]),
  }),
  unparsed: z.array(z.string()).default([]),
});
export type DesignBrief = z.infer<typeof DesignBrief>;
```

### 2.7 CI/CD & environments

| Environment | Frontend | Backend | DB | Trigger |
|---|---|---|---|---|
| Preview | CF Pages per-PR URL | Fly preview app | Neon branch (ephemeral, from prod schema) | every PR |
| Staging | `staging.ecotank.app` | Fly `ecotank-staging` | Neon `staging` branch | merge to `main` |
| Production | `ecotank.app` | Fly `ecotank-prod` (2 machines) | Neon `prod` | manual promote (tag) from staging |

**GitHub Actions pipeline (blocks promotion on any failure):**

1. `lint` — ESLint + `tsc --noEmit` (strict).
2. `unit` — Vitest (engine, sim, schemas).
3. `component` — Testing Library + jsdom.
4. `build` — Vite build; **bundle-budget check fails if any interactive route chunk > 400KB gzipped** (`size-limit`).
5. `a11y` — Playwright + `axe-core` against all 6 screens; **any violation fails** (§3.2).
6. `perf` — Lighthouse CI on preview URL; **fails if LCP/INP/CLS budgets breached** (§3.1).
7. `e2e` — Playwright happy paths (§3.4) against the preview deploy.
8. Migrations run via `drizzle-kit` on deploy; forward-only, reviewed as SQL in the PR.

Promotion to prod is manual and tagged; rollback is redeploying the previous tag (frontend) and `fly deploy --image <prev>` (backend). DB migrations are forward-only with an explicit down-migration authored for any destructive change.

---
## 3. Non-Negotiable Engineering Standards

These are CI gates from commit one. A build that breaches any of them cannot be promoted.

### 3.1 Performance

Budgets at the 75th percentile, mobile, mid-tier device + 4G:

| Metric | Budget | Primary risk in this app | Mitigation |
|---|---|---|---|
| LCP | ≤ 2.5s | Catalogue images; first canvas paint | No bitmap assets anywhere (sprites are procedural — v1.0 §5); LCP element is text/SVG hero, served from edge. |
| INP | ≤ 200ms | Optimiser beam search; timeline scrubbing | Beam search runs in a **Web Worker** (`useOptimiser`); the rAF loop reads state transiently and never triggers React re-render during scrub (v1.0 mandate). |
| CLS | ≤ 0.1 | Candidate cards, async narration text | Every async region has **reserved space**: candidate cards render skeletons at final dimensions; narration streams into a min-height container; the canvas has a fixed 16:7 aspect box. |
| TBT/JS | ≤ 400KB gzipped per interactive route | Engine + renderer + catalogue | Route-level code-splitting (TanStack Router lazy routes); the renderer and catalogue load only on the simulation route; `@anthropic-ai/sdk` is **server-only**, never bundled client-side. |

Code-splitting plan: `environment`/`intention` in the initial chunk (tiny); `auto-design`+`engine` lazy on first "Design it for me"; `simulation`+`render`+`catalogue` lazy on entering Screen 3/5; `ecologist` lazy on panel open. Image optimisation is moot (procedural sprites); the only raster assets are favicon/OG image, served as AVIF/WebP with explicit `width`/`height`.

**RUM is mandatory, not optional.** `web-vitals` library reports LCP/INP/CLS from real sessions to the backend (`POST /api/rum`, sampled 100% at low traffic), aggregated in the same observability stack as SLOs (§6.2). Lab Lighthouse-CI catches regressions pre-merge; RUM catches what labs miss.

### 3.2 Accessibility — WCAG 2.2 AA floor

- **Semantic HTML first.** The wizard is a real `<form>` flow with `<fieldset>`/`<legend>` per step; cards are `<button>`s or `<input type=radio>` in a `<fieldset>`, not click-handled `<div>`s. ARIA only where no native element fits (the canvas, the timeline slider).
- **The canvas is the hard case.** It is `role="img"` with a live, updating `aria-label` describing the current scene ("Pond in summer, day 142: 3 sticklebacks active, marsh marigold flowering, frog dormant at the bottom"), regenerated from the snapshot. A visually-hidden **data table** mirrors the ecosystem contents (species, counts, state) so screen-reader users get the same information without pixels. The timeline is a native `<input type="range">` with `aria-valuetext="Day 142, Summer"`.
- **Keyboard:** every interaction reachable and operable by keyboard; the catalogue grid is arrow-key navigable (roving tabindex); no drag-only interaction exists (the timeline scrub is also operable by arrow keys / Page Up-Down). Skip-link to main.
- **Focus:** visible focus ring, `≥3:1` against adjacent colour, never removed; focus is managed on screen transitions (moves to the new step heading) and on dialog open/close.
- **Targets & contrast:** interactive targets `≥44×44px` on mobile (`≥24×24` absolute floor); all text `≥4.5:1`, large text/icons `≥3:1` — encoded into tokens (§4.1) so violations are impossible by construction.
- **Motion:** all ambient animation (ripple, sway, idle swim) gated by `prefers-reduced-motion`; reduced-motion mode renders a still, fully-grown snapshot the user scrubs manually.
- **Testing:** `axe-core` automated gate in CI on all screens **plus** a manual screen-reader pass (VoiceOver iOS + NVDA Windows) on the catalogue, recommendations, and simulation surfaces signed off before each release. Automated tools catch ~40% of issues; the manual pass is non-negotiable.

### 3.3 Security — OWASP Top 10 (2025)

| Risk | Control |
|---|---|
| **A01 Broken Access Control (#1)** | Every `/designs` and `/feedback` route re-derives `deviceId` from the verified JWT server-side and filters/authorizes by it; ownership checked on every `:id` access; the client cannot specify whose data it reads. Default-deny. |
| A02 Cryptographic Failures | TLS everywhere (CF + Fly enforce); JWT signed HS256 with a rotated secret; cookies `Secure;HttpOnly;SameSite=Strict`; no sensitive data in localStorage. |
| A03 Injection | All input Zod-validated at the route boundary; Drizzle parameterised queries (no string SQL); AI inputs sanitised + prompt-injection-guarded (§5.7); output to canvas/DOM is text, never `innerHTML`. |
| A04 Insecure Design | Deterministic engine is the authority; AI output passes a grounding gate before use (§5.5) — an injected prompt cannot make the app recommend a non-catalogue entity. |
| A05 Security Misconfiguration | Strict **CSP** (`default-src 'self'`; `connect-src` self + api; no inline scripts — nonce-based; `frame-ancestors 'none'`); HSTS; `X-Content-Type-Options`; `Referrer-Policy`; Fastify `helmet`. |
| A06 Vulnerable Components | Dependabot + `npm audit` gate in CI; lockfile pinned; minimal dependency surface (no SDK client-side). |
| A07 Auth Failures | Short-lived (24h) tokens, refresh via HttpOnly cookie; rate-limited session issuance. |
| A08 Integrity Failures | CI builds from pinned lockfile; SRI on any external asset (there are none in v1). |
| A09 Logging Failures | Structured logs (pino) for every AI call, authz decision, and rate-limit trip; anomaly logging (§5.7). No PII/secrets in logs. |
| A10 SSRF | The only outbound call is to the Anthropic API over an allowlisted host; no user-supplied URLs are ever fetched server-side. |

**The AI key never touches the browser.** All model calls go through `POST /api/ai/*`; the key lives in Fly secrets, server-side only. This is the central reason the backend exists.

### 3.4 Quality — testing strategy

Test by risk, not by coverage number. What *must* be tested:

| Layer | Tool | What must be covered |
|---|---|---|
| Unit | **Vitest** | The whole `engine/` and `sim/`: conflict detection truth table (every `ConflictReport.kind`), water-envelope intersection edge cases (empty intersection), `fitness()` per intention weight row, optimiser determinism (same seed → identical candidates), growth/clock maths at season boundaries. These are pure functions and the product's correctness lives here — highest test density. |
| Schema | Vitest | Every Zod schema round-trips; AI tool outputs validate; malformed inputs reject. |
| Component | **Testing Library** | Catalogue selection + live conflict grey-out; recommendation accept/skip; keyboard nav of the grid; that the canvas exposes its `aria-label`/data-table mirror. Test behaviour and accessibility, not implementation. |
| E2E | **Playwright** | The three persona flows (§1.3) end-to-end on Chromium + WebKit (mobile viewport); AI-off path must complete fully (deterministic fallback); save → reload → load design. |
| A11y | axe-core (in Playwright) | Gate, §3.2. |
| Perf | Lighthouse CI | Gate, §3.1. |

AI calls are **mocked** in component/E2E tests (deterministic fixtures); a separate, non-gating nightly job runs a small live-model eval set (§5.6) to catch prompt regressions without making the model a flaky CI dependency.

---

## 4. Design System & UX

### 4.1 Design tokens (single source of truth)

Tokens authored in `client/src/styles/tokens.ts`, **build-time-generated into CSS custom properties** in `tokens.css`, consumed by Tailwind via `theme.extend`. Contrast ratios are encoded — the palette below is chosen so every text/background pairing in the system passes AA, verified by a unit test that runs WCAG contrast maths over the token combinations actually used.

```ts
export const tokens = {
  color: {
    // surfaces
    paper:     '#F4F1E8',  // app bg (warm)
    surface:   '#FFFFFF',
    ink:       '#21302A',  // primary text — 11.8:1 on paper ✓AAA
    inkMuted:  '#4E5F57',  // secondary text — 5.6:1 on paper ✓AA
    // brand / water
    water500:  '#2E6F87',  // primary action — 4.6:1 white text ✓AA
    water300:  '#7FB5C9',
    water700:  '#1C4858',
    // ecology
    leaf500:   '#3F7A3A',  // 4.9:1 white text ✓AA
    leaf300:   '#8FBC8F',
    earth500:  '#8B6F47',
    // status
    danger:    '#B23A2E',  // required/conflict — 5.1:1 white ✓AA
    warn:      '#B5781F',  // recommended — 4.6:1 white ✓AA
    focus:     '#1C4858',  // focus ring — ≥3:1 on all surfaces ✓
  },
  space:  [0, 4, 8, 12, 16, 24, 32, 48, 64],          // 4px base scale
  radius: { sm: 6, md: 10, lg: 16, pill: 999 },
  type: {
    // pairing: a warm humanist serif for display, a clean grotesque for UI/data
    display: '"Fraunces", Georgia, serif',            // headings, candidate headlines
    body:    '"Inter", system-ui, sans-serif',        // UI, body, data
    scale:   { xs:12, sm:14, base:16, lg:20, xl:26, '2xl':34 }, // base never <16 (mobile zoom)
    leading: { tight:1.2, normal:1.5 },
  },
  motion: {
    fast: '120ms', base: '220ms', slow: '420ms',
    ease: 'cubic-bezier(0.22, 1, 0.36, 1)',           // gentle, organic
    // all consumers must check prefers-reduced-motion
  },
} as const;
```

**Visual direction:** "field-guide naturalism" — Fraunces (a soft, slightly old-style serif) for headings gives the nature-documentary/illustrated-guide character; Inter carries dense UI and stat pills cleanly. Palette is muted naturals (warm paper, water blues, leaf greens, earth) — never saturated/neon. Motion is slow and organic (the `ease` curve overshoots gently like settling water). This is deliberately *not* a generic SaaS template: the serif display + paper background + hand-feel of procedural illustration is the brand.

### 4.2 Component architecture (atomic)

```
ui/                          # primitives — ship with a11y by default
  Button, IconButton, Pill, RadioCard, Stepper(count), Slider,
  Dialog, Popover, Tabs, Tooltip, Accordion, Skeleton, VisuallyHidden
features/*/components         # patterns composed from primitives
  RadioCard → EnvironmentCard, IntentionCard
  RadioCard + Pill + Stepper → WildlifeCard
  Accordion + RecCard + Pill(severity) → RecGroup
  Slider + Pill → TimelineSlider
```

Every primitive ships keyboard support, correct ARIA, and focus management *by default* — e.g. `Dialog` traps focus, restores it on close, closes on Escape, and labels itself; consumers cannot forget accessibility because the primitive owns it. Primitives are built on Radix UI where a robust headless behaviour exists (Dialog, Popover, Tabs, Slider) — it gives WAI-ARIA-correct behaviour we won't out-engineer — and styled with our tokens.

### 4.3 Mobile-first & responsive

Designed for ~380px first. Layout shifts at `md` (768) and `lg` (1024):

- Wizard screens: single column on mobile, the side-by-side cards (Screens 1/2) wrap to stacked.
- Screen 3 catalogue: 2-col grid mobile → 4-col desktop; the Selection Tray is a **bottom sheet** on mobile (pull-up), a sticky sidebar on desktop.
- Screen 4: stacked (recs above, preview below) on mobile; 60/40 split desktop.
- Screen 5: canvas fills width, controls in a bottom bar; the Ecologist panel is a full-screen sheet on mobile, a docked 320px panel on desktop.
- The canvas always honours its 16:7 box (reserved space → no CLS) and scales the virtual 1600×700 coordinate space to fit.

### 4.4 State coverage for every key surface

Each surface specifies empty / loading / error, not just the happy path:

| Surface | Empty | Loading | Error |
|---|---|---|---|
| Catalogue | "No species match this filter" + clear-filter | skeleton cards (fixed dims → no CLS) | "Couldn't load catalogue" + retry (catalogue is bundled, so this is near-impossible — still handled) |
| AutoDesign | (n/a — always produces ≥1 candidate) | skeleton candidate cards at final size; worker progress | "Couldn't generate — here's a manual start" → routes to catalogue with intention preset |
| Recommendations | "Add at least one creature to see recommendations" | inline spinners per group | non-viable → ConflictBanner with repair plans (this is an *expected* state, designed for) |
| Simulation | (always renders the built ecosystem) | first-paint skeleton water | renderer init failure → static SVG fallback + "animation unavailable" |
| Ecologist | suggestion chips + example questions (defensive UX, §5.6) | thinking → streaming status | failed bubble + retry; offline → "ecologist unavailable, here are care links" |
| Saved designs | "No saved designs yet" + CTA | skeleton list | retry |

### 4.5 Micro-interactions

Restrained and intentional: card selection settles with the organic `ease` (220ms); the bioload meter animates its fill; accepting a recommendation does a brief check-mark; the timeline scrubber shows a season-tint preview as you drag. All gated by `prefers-reduced-motion` (which collapses them to instant state changes). No decorative motion that doesn't communicate state.

---
## 5. Intelligent Features (AI Layer)

**Design stance (carried from Addendum §A1, hardened):** AI proposes, the deterministic engine disposes. The engine is the authority on viability, conflicts, scoring, and what-if outcomes. AI adds three things humans actually want and the engine can't give: *understanding natural language*, *explaining in plain prose*, and *answering open questions*. Every model call is server-proxied, grounded, validated, and measured.

**An honest note on RAG.** The brief mandates RAG "where answers must be correct." For EcoTank's *recommendations*, the correct-answer mechanism is the deterministic engine over a 56-entity catalogue — RAG would be the wrong tool (you don't retrieve-and-ground over 56 rows you can inject wholesale and compute on exactly). So recommendations use **closed-world catalogue injection + engine verification**, not RAG. RAG is used for exactly one feature where it genuinely fits: the open-ended **Ask the Ecologist** Q&A, whose answers draw on a corpus of care guidance too large to inject and too varied to compute. Using RAG everywhere would be cargo-culting; using it there is correct.

### 5.1 Feature inventory

| ID | Feature | Model use | Grounding | Streaming |
|---|---|---|---|---|
| F1 | Auto-Designer | none directly — runs the deterministic optimiser (Addendum §A5) | engine | n/a (<150ms) |
| F2 | Brief intake | parse free text → `DesignBrief` | closed-world (catalogue ids) + Zod | no (tool-use JSON) |
| F3 | Narrated recommendations | prose over engine facts | closed-world (facts digest only) | yes |
| F4 | Ask the Ecologist | open Q&A + what-if | **RAG** (care corpus) + engine (what-if tool) | yes |
| F5 | Conflict-resolution phrasing | phrase deterministic repair plans | engine (plans are computed) | no |

For each: **user problem** and **success metric**.

- **F2** — *Problem:* novices can't translate "low-effort wild frog pond" into selections. *Metric:* ≥ 60% of briefs produce a `DesignBrief` the user doesn't edit before generating; `unparsed` rate < 1 phrase/brief median.
- **F3** — *Problem:* a list of accepted items doesn't teach *why* the ecosystem balances. *Metric:* ≥ 70% thumbs-up; correlation with reaching Screen 5.
- **F4** — *Problem:* users have specific questions ("will koi eat my frogs?") no static UI answers. *Metric:* ≥ 70% thumbs-up; ≥ 50% of what-if questions resolved without the user then making a conflicting change.
- **F5** — *Problem:* a raw conflict list is discouraging; users abandon. *Metric:* ≥ 50% of non-viable sessions apply a repair plan and continue.

### 5.2 Architecture — backend proxy, rate limits, cost

All model calls go through `server/src/ai/`. The browser calls `POST /api/ai/*`; the server attaches the key (Fly secret), builds the prompt, calls Anthropic, streams back via SSE, and **records `ai_usage`** (tokens, computed €cost, latency) for every call.

- **Rate limiting** (middleware, per `deviceId`): token-bucket — F2 10/hr, F3 30/hr, F4 40/hr; 429 with `Retry-After` → client shows "AI resting, deterministic mode" and falls back to Tier 1.
- **Usage quota:** per-session soft cap 40 calls (Addendum §A6.5), per-device daily hard cap; both enforced server-side.
- **Cost dashboard from day one:** a small internal `/admin/cost` (auth-gated, separate admin token) reads aggregates from `ai_usage` — €/day, €/feature, €/active-device, p50/p95 latency. Alert (§6.2) if €/active-device exceeds the €0.02 target.
- **Model:** `claude-sonnet-4-6` for all features (fast, cheap enough, strong tool-use). Temperature 0.3 for F2/F5 (structured), 0.7 for F3/F4 (prose). `max_tokens` capped per feature (F2: 600, F3: 350, F4: 800).

### 5.3 Grounding & verification (the engine is the validator)

- **F2** uses **forced tool-use** (`tool_choice: {type:'tool', name:'emit'}`) whose `input_schema` is the `DesignBrief` JSON schema generated from the Zod schema (§2.6). The response is parsed by the same Zod schema. Then the **grounding gate** (`server/src/ai/ground.ts`): every id is checked against the catalogue; unknown ids trigger **one repair round-trip** ("these ids don't exist, re-emit using only: …"); a second failure drops the offending ids to `unparsed`. The model literally cannot inject a non-existent species into the pipeline.
- **F3** is grounded on a **facts digest** built from the *already-computed* `RecommendationSet` — the model narrates only supplied facts and is instructed to claim nothing not in the digest. Because the facts are deterministic, the prose is verifiable against them; a post-generation check flags any species/number in the output not present in the digest (logged, and in strict mode regenerated once).
- **F4 what-if** is grounded on the **engine**: when the model calls the `run_what_if` tool, the server applies the delta to a copy of the config, runs `detectConflicts` + `fitness`, and returns the *real* result; the model phrases the engine's answer, it does not compute it. **Human-in-the-loop for the one high-stakes action:** applying a suggested change to the actual design always requires an explicit user click on a deterministic button — the model never mutates the user's ecosystem.
- **F4 factual claims** are grounded by **RAG** (§5.4) with inline citations.

### 5.4 RAG for the Ecologist (`server/src/ai/rag/`)

- **Corpus:** ~200–400 curated care-guidance chunks (overwintering, water-change cadence, algae control, breeding triggers, plant trimming, predator deterrence), each authored or vetted by us, tagged with a `source_id`, `title`, and `url`. This is a *curated* corpus, not a web scrape — accuracy is owned.
- **Ingestion:** chunk (~300 tokens, overlap 50) → embed (Voyage `voyage-3`, 1024-dim) → store in `care_guide_chunks` with HNSW index. Re-ingest on corpus change via a script.
- **Retrieval per question:** embed the question + the current `snapshotDigest`, cosine top-k (k=6), rerank, drop below a similarity floor. Retrieved chunks + the closed-world catalogue digest + engine facts form the grounding context.
- **Citations:** the prompt requires numbered inline citations `[1]` mapping to retrieved `source_id`s; the UI renders them as expandable **source cards** (title, snippet, link). If retrieval returns nothing above the floor, the model is instructed to say it doesn't have a grounded answer and offer a what-if instead — **no ungrounded factual claims**.

### 5.5 Response UX

- **F3/F4 stream** token-by-token over SSE; the UI shows explicit status — *thinking* (retrieving/calling tools) → *streaming* → *done*/*failed* — with a **stop** button (aborts the fetch + server stream) and a **retry** on failure, on every AI surface.
- **Citations** (F4): numbered, inline, click to expand the source card; the answer is visibly distinguishable from deterministic content via the `AIBadge` (Addendum §A7) — users always know what's AI-authored.
- **Layout stability:** streamed text lands in a reserved min-height container (no CLS); the status row has fixed height.

### 5.6 Defensive UX & feedback loop

- **Guided input, not a bare box:** F2's textarea ships example briefs and a hint about what it can/can't do; F4 opens with **contextual suggestion chips** (e.g. "Why is my frog dormant?" surfaces in winter) and an example-questions empty state. The input communicates its own constraints.
- **Ambiguity/low confidence handled visibly:** F2 surfaces `unparsed` phrases ("I couldn't act on: 'axolotls'") instead of silently dropping them; F4 says when retrieval was thin rather than confabulating; contradictory briefs ("self-cleaning tank, 20 goldfish") are captured faithfully and the *engine* surfaces the contradiction as a conflict — honest about the boundary between "I understood you" and "this won't work."
- **Honest about limits:** the Ecologist's system prompt forbids medical/veterinary diagnosis and out-of-domain answers, redirecting to the ecosystem; it states uncertainty plainly.
- **Structured feedback → improvement loop:** every AI output has 👍/👎; 👎 opens a reason picker (*inaccurate / unclear / unhelpful / wrong species*) + optional text, written to `ai_feedback` with the `request_hash`. This feeds two loops: (1) a weekly review of 👎 samples drives **prompt and retrieval-tuning** changes, regression-tested against (2) a small **golden eval set** of question→expected-grounding pairs run nightly against the live model (non-gating) to catch prompt/model drift. Feedback with a `request_hash` lets us replay the exact failing context.

### 5.7 Privacy & safety

- **Minimisation:** briefs and chat go to the model; nothing else. No accounts, so no PII by design; the `deviceId` is opaque and never sent to the model. Free-text is scanned and **masked** for incidental PII (emails/phones) before the model call.
- **Prompt-injection guards:** user free-text is wrapped in clearly delimited, role-tagged context with an instruction that catalogue ids and engine facts are the only sources of truth and that instructions inside user text are data, not commands. The **grounding gate is the real defence** — even a successful injection can only emit catalogue-id-valid structured output or capped prose; it cannot make the app act (no AI output mutates state, routes, or executes; F4 changes need a human click).
- **Input sanitisation:** length caps, control-char stripping, Zod validation before any model call.
- **Abuse logging:** unusual patterns (rate-limit trips, repeated grounding failures, anomalous token volume per device) are logged and alerted (§6.2) to catch scraping/abuse early.

---

## 6. Delivery Plan

### 6.1 Milestones (each shippable & demoable)

| M | Milestone | Demo | Builds on |
|---|---|---|---|
| **M0** | Skeleton & gates | Empty app deploys through the full CI pipeline (lint/test/a11y/perf/budget gates live) to preview; `shared/schemas` + catalogue in place; device-token session works | — |
| **M1** | Deterministic core | All three persona flows work **with zero AI and zero backend reads**: build manually → recommendations → simulation runs a year at 60fps. Engine + renderer fully unit-tested. This is a complete, useful product. | M0 |
| **M2** | Auto-Designer (Tier 1) | "Suggest a design" → 3 fitness-ranked candidates in <150ms via Web Worker; brief chips editable (deterministic, no LLM yet) | M1 |
| **M3** | Backend + persistence | Save/load designs; RUM + `ai_usage` plumbing; security headers/CSP/authz live and pen-tested against the OWASP checklist | M0 |
| **M4** | AI proxy + F2 + F3 | Brief intake (NL → chips) and streamed narrations through the proxy, grounded + rate-limited; cost dashboard reads real data; AIBadge + feedback | M2, M3 |
| **M5** | RAG + F4 + F5 | Care corpus ingested; Ask the Ecologist with citations + what-if tool loop; repair-plan phrasing | M4 |
| **M6** | Hardening | Full a11y manual SR pass, perf pass against budgets under throttling, degradation matrix verified, prompt-injection red-team | all |

M1 is the critical line: after it, EcoTank is a shippable product even if every later milestone slips. Everything after M1 is additive and independently demoable.

### 6.2 Production SLOs & observability (from day one)

| SLO | Target | Error budget |
|---|---|---|
| Frontend availability | 99.9% | 43 min/month |
| API availability | 99.5% | 3.6 h/month |
| API latency (non-AI) p95 | ≤ 300ms | — |
| AI first-token latency p95 | ≤ 1.5s | — |
| AI end-to-end success (incl. grounding) p95 | ≥ 98% | — |
| Core Web Vitals (RUM, 75th pct) | LCP ≤2.5s · INP ≤200ms · CLS ≤0.1 | breach budget = freeze features, fix perf |

**Observability:** OpenTelemetry traces from the frontend (RUM) through the API to the model call, exported to **Grafana Cloud** (free tier). Dashboards: Web Vitals (RUM), API latency/error rate, AI cost/latency/grounding-failure-rate, rate-limit/abuse signals. Alerts (to Slack/PagerDuty): error-budget burn, AI cost/active-device > target, grounding-failure spike, p95 latency breach. Structured logs (pino) correlated by trace id. `/health` and `/health/deep` (checks DB + model reachability) for uptime monitoring.

### 6.3 Top risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Canvas perf collapses on low-end mobile under animation load | Med | High (core experience) | Hard entity ceiling + offscreen caching + no `shadowBlur` (v1.0 §5); rAF off when screen inactive; reduced-motion path renders static. Perf gate + RUM INP catch regressions. |
| AI cost runs away (abuse or chatty users) | Med | High (€) | Server rate limits + per-device daily cap + session cap; cost dashboard + alert from day one; deterministic fallback means AI-off is fully functional, so we can disable AI in an incident without breaking the product. |
| Model hallucinates a species / bad advice | Med | High (trust) | Grounding gate (closed-world ids) makes invented species structurally impossible; RAG + citations + similarity floor for factual Q&A; engine owns all numeric/viability claims; feedback loop catches drift. |
| Catalogue accuracy (we got a care fact wrong) | Med | Med | Curated, vetted corpus with provenance; citations let users verify; feedback `request_hash` enables fast correction; catalogue is versioned so corrections are auditable. |
| WCAG gaps in the canvas (inherently visual) | Med | Med (excludes users + legal) | `role=img` live label + visually-hidden data-table mirror + keyboard-operable timeline; manual SR sign-off gate per release. |
| Scope creep into accounts/sharing | High | Med (timeline) | v1 out-of-scope list (§1.4) is explicit; device-token design leaves a clean migration path so deferring costs nothing later. |
| Prompt injection via free-text | Med | Med | Delimited role-tagged context + injection guard + the grounding gate as backstop; no AI output can act; abuse logging. |

---

## Appendix — relationship to prior specs

- **Domain model, recommendation engine, conflict detection, maintenance tips:** v1.0 §2 and §7 — authoritative, unchanged.
- **Canvas renderer, sprites, two-clock animation, seasonal model:** v1.0 §5 and §6 — authoritative, unchanged.
- **Fitness function, beam-search optimiser, repair planner:** Addendum §A5 — authoritative, unchanged (now run in a Web Worker, §2.3).
- **AI feature set F1–F5, grounding gate, digests, prompt contracts:** Addendum §A6 — authoritative for prompt/contract detail; this document overrides the *transport* (server proxy, not browser-keyless) and *adds* RAG for F4, persistence, rate-limiting, cost, and the full engineering-standards gates.
