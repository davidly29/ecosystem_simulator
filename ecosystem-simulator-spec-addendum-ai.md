# EcoTank — Addendum A: Intelligence & Optional AI Integration

**Extends the v1.0 spec. Nothing in v1.0 is removed; this layer is strictly additive and strictly optional at runtime.** The app must remain fully functional with AI disabled or unreachable.

---

## A1. Design Principles (non-negotiable)

1. **AI proposes, the engine disposes.** The deterministic engine from §7 remains the *sole authority* on viability, conflicts, scoring, and severity. AI output is never shown to the user until it has passed through `buildRecommendations()` and conflict detection. An AI suggestion that fails validation is repaired or discarded — never rendered raw.
2. **Closed-world grounding.** The AI may only reference entities that exist in the seed catalogue, by exact `id`. Any response containing an unknown id is a *protocol violation*, triggering an automatic repair round-trip (§A6.4). The AI cannot invent species, plants, or facts about water chemistry — it selects, ranks, and explains over the catalogue.
3. **Two-tier intelligence.** Tier 1 is a new **deterministic optimiser** (§A5) — pure TypeScript, no network, always available. Tier 2 is the **LLM layer** (§A6) which adds natural-language intake and narration *on top of* Tier 1. This ordering matters: most of the perceived "intelligence" should come from Tier 1, so the AI-off experience is still smart.
4. **Graceful degradation, visibly.** If the LLM is disabled, errors, or times out, every AI-enhanced surface falls back to its deterministic equivalent and shows a quiet "offline mode" pill — never a blocking error, never a dead screen.
5. **Determinism is preserved where it matters.** LLM calls are inherently non-deterministic; therefore they only ever produce *inputs* to the deterministic pipeline (a candidate config, a phrasing of fixed facts). Given the same accepted config + seed, the simulation and recommendations are bit-identical whether AI was used to arrive at them or not.

---

## A2. Feature Set & Priorities

| # | Feature | Tier | Priority | One-liner |
|---|---|---|---|---|
| F1 | **Auto-Designer** ("Design it for me") | 1 (deterministic) + 2 (narration) | P0 | From environment + intention + volume (+ optional free-text brief), generate 3 ranked complete ecosystem candidates with trade-off summaries. |
| F2 | **Natural-language brief intake** | 2 | P0 | A free-text box — "low-effort pond that attracts frogs and looks wild" — parsed by the LLM into structured constraints that seed F1. |
| F3 | **Narrated recommendations** | 2 | P1 | Replace/augment templated reason bullets on Screen 4 with a 2–3 sentence ecological narrative per group, generated from engine facts only. |
| F4 | **Ask the Ecologist** | 2 | P1 | A grounded chat panel on the Simulation screen that answers questions about *this* ecosystem ("why are my frogs at the bottom?", "what happens if I add koi?") using the live snapshot + catalogue as context. "What if" questions are answered by actually running the engine. |
| F5 | **Smart conflict resolution** | 1 + 2 | P2 | When `viable === false`, the optimiser computes the minimal set of removals/substitutions restoring viability; the LLM phrases the choice ("Swap the goldfish for white clouds and your shrimp are safe"). |

Build F1+F2 together first; F3 is cheap once the provider exists; F4 and F5 follow.

---

## A3. Architecture Changes

### Module map additions

```
src/
├── engine/
│   ├── fitness.ts            // NEW — fitness(config) → FitnessReport (§A5.1)
│   ├── optimizer.ts          // NEW — beam search over catalogue (§A5.2)
│   └── repair.ts             // NEW — minimal-edit conflict resolution (F5)
│
├── ai/                       // NEW — the only module allowed to perform network I/O
│   ├── provider.ts           // complete() and stream() — plain fetch to Messages API, no key needed
│   ├── schemas.ts            // zod schemas mirroring every AI I/O type; single source of truth
│   ├── prompts/
│   │   ├── briefIntake.ts    // F2 system prompt + few-shot examples
│   │   ├── narrate.ts        // F3
│   │   ├── ecologist.ts      // F4
│   │   └── shared.ts         // catalogue digest builder, output-contract preamble
│   ├── ground.ts             // id validation, repair round-trip, response sanitiser (§A6.4)
│   ├── context.ts            // builds compact context blocks: catalogueDigest(), snapshotDigest(), engineFactsDigest()
│   └── cache.ts              // sessionStorage memo keyed on hash(prompt+context)
│
└── components/
    ├── ai/ (AIToggle, BriefInput, CandidateCard, TradeoffTable, EcologistPanel, OfflinePill, AIBadge)
    └── screens/AutoDesignScreen.tsx   // NEW optional screen between Intention and Catalogue
```

New dependency: **zod** (^3.23) for runtime schema validation of all AI responses. No other new dependencies. The Anthropic SDK is **not** used — call the Messages API with plain `fetch` to keep the bundle lean.

### Dependency rules (amended)

- `ai/` may import `data/`, `engine/`, `sim/`. **Nothing outside `components/` imports `ai/`** — the engine must never depend on the AI layer (this enforces principle A1.1 structurally).
- `engine/fitness.ts`, `optimizer.ts`, `repair.ts` follow the existing rule: pure functions, import only `data/`.

### API access — zero-config (artifact-hosted)

This app runs as a Claude artifact inside claude.ai. In that environment, the Anthropic Messages API is available **without an API key** — authentication is handled by the host. No key management, no proxy, no SDK, no `Authorization` header.

```ts
// ai/provider.ts — the entire API surface

export async function complete(req: AIRequest): Promise<AIResult> {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",   // always Sonnet 4.6
        max_tokens: 1000,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
        ...(req.jsonSchemaName && {
          tools: [{ type: "custom", name: "emit", input_schema: SCHEMAS[req.jsonSchemaName] }],
          tool_choice: { type: "tool", name: "emit" },
        }),
      }),
    });
    const data = await res.json();
    const text = data.content.map((b: any) => b.type === "text" ? b.text : "").filter(Boolean).join("\n");
    const toolInput = data.content.find((b: any) => b.type === "tool_use")?.input;
    return { ok: true, json: toolInput, text, latencyMs: /* tracked */ 0 };
  } catch {
    return { ok: false, reason: "network", latencyMs: 0 };
  }
}
```

**No `NullProvider` / `AIToggle` needed for key gating.** The AI is always reachable. The `AIToggle` in the UI still exists but purely as a user preference ("I want deterministic-only mode"), stored in Zustand — it never manages credentials. When toggled off, AI surfaces fall back to Tier 1 exactly as before, but the fallback reason is user choice, not missing infrastructure.

Temperature: 0.3 for structured intake/repair tasks, 0.8 for narration/chat (set per-call in the prompt modules, not in the provider).

---

## A4. Data Model Additions (`data/types.ts`)

```ts
// ───────────────────────── Brief & constraints (F2 output) ─────────────────────────

/** Structured constraints extracted from a free-text brief. Every field optional;
 *  absent = no constraint. This is the ONLY thing the LLM produces for F1/F2. */
export interface DesignBrief {
  environment?: EnvironmentType;
  intention?: Intention;
  volumeLitres?: number;
  mustIncludeWildlifeIds?: string[];   // validated catalogue ids only
  mustExcludeWildlifeIds?: string[];
  mustIncludePlantIds?: string[];
  preferences: {
    maintenanceEffort?: 'minimal' | 'moderate' | 'enthusiast';
    visualStyle?: 'wild' | 'manicured' | 'colourful' | 'minimalist';
    biodiversityFocus?: WildlifeCategory[];   // e.g. ['amphibian'] for "I want frogs"
    childSafe?: boolean;                      // suppresses deep-water-only designs in tips
  };
  unparsed: string[];   // phrases the model could not map — surfaced to the user as "I couldn't act on: …"
}

// ───────────────────────── Fitness & candidates (F1) ─────────────────────────

export interface FitnessReport {
  total: number;                        // 0–100 weighted composite
  axes: {
    viability: number;                  // 0 or gated — hard conflicts zero the total
    waterStability: number;             // envelope width + substrate pH alignment
    nutrientLoop: number;               // filtration + detritivore coverage vs bioload
    biodiversity: number;               // categories, zones and trophic roles covered
    aesthetic: number;                  // seasonal colour variance, height layering, palette spread
    effort: number;                     // inverse of feeding/pruning burden
  };
  intentionWeights: Record<keyof FitnessReport['axes'], number>; // the weight row used
}

export interface EcosystemCandidate {
  id: string;                           // 'candidate-1'…
  config: EcosystemConfig;              // complete: wildlife + accepted recs filled in
  fitness: FitnessReport;
  recommendations: RecommendationSet;   // pre-computed for instant Screen 4 hand-off
  headline: string;                     // ≤8 words. Deterministic template, optionally LLM-rewritten (F3)
  tradeoffs: string[];                  // 2–4 bullets, same sourcing rule as headline
}

// ───────────────────────── Ecologist chat (F4) ─────────────────────────

export interface EcologistTurn {
  role: 'user' | 'assistant';
  text: string;
  whatIf?: {                            // present when the engine was consulted
    deltaDescription: string;           // "added 2× koi"
    resultingConflicts: ConflictReport[];
    fitnessBefore: number;
    fitnessAfter: number;
  };
}

// ───────────────────────── AI plumbing ─────────────────────────

export interface AIRequest {
  task: 'brief-intake' | 'narrate' | 'ecologist' | 'repair-phrasing';
  system: string;
  user: string;                         // includes context digests
  jsonSchemaName?: keyof typeof import('../ai/schemas').SCHEMAS; // set ⇒ JSON mode + zod validation
}

export type AIResult =
  | { ok: true; json?: unknown; text?: string; latencyMs: number }
  | { ok: false; reason: 'no-key' | 'network' | 'timeout' | 'invalid-json' | 'grounding-failed'; latencyMs: number };
```

---

## A5. Tier 1 — The Deterministic Optimiser

This is the heart of "more intelligent". It must work with the AI fully disabled.

### A5.1 Fitness function (`engine/fitness.ts`)

`fitness(config): FitnessReport`. Each axis scored 0–100 from engine facts already computed in v1.0 (reuse `bioload.ts`, `conflicts.ts`, scoring internals — refactor shared pieces into `scoring.ts` exports rather than duplicating):

- **viability** — 100 if no hard conflicts, else 0 *and the composite total is forced to 0*. Soft conflicts −15 each.
- **waterStability** — width of the intersected envelope relative to the union (wider shared comfort band = more stable), +bonus if substrate `phEffect` points into the envelope centre, −penalty per species sitting at the extreme edge of the envelope.
- **nutrientLoop** — `min(100, 60·(plantFiltrationCapacity / bioload) + 40·detritivoreCoverage)` where detritivoreCoverage is 1 if a detritivore is present at adequate count, else 0.
- **biodiversity** — 20 pts per distinct `WildlifeCategory`, 10 per covered `PlantZone`, 15 if both a grazer and a predator-free shoal exist, capped 100.
- **aesthetic** — seasonal palette variance across accepted plants (mean pairwise hex distance spring↔autumn), height layering (presence of ≥3 distinct `matureHeightCm` bands), wildlife `accentHex` hue spread.
- **effort** — start 100; −10 per daily-feeding species not covered by the nutrient loop, −8 per `fast` growth plant (pruning), −10 if netting/winter tasks apply, floor 0.

**Intention weight rows** (these ARE the product personality — do not tweak casually):

| | viability | waterStability | nutrientLoop | biodiversity | aesthetic | effort |
|---|---|---|---|---|---|---|
| sustainability | gate | 0.20 | **0.35** | 0.10 | 0.05 | **0.30** |
| wildlife | gate | 0.15 | 0.15 | **0.45** | 0.10 | 0.15 |
| aesthetic | gate | 0.15 | 0.10 | 0.10 | **0.50** | 0.15 |

### A5.2 Search (`engine/optimizer.ts`)

`generateCandidates(seedBrief: DesignBrief, baseConfig, n = 3): EcosystemCandidate[]`

Beam search, fully seeded (master seed → reproducible candidates):

1. **Seed pool.** Start states = each viable wildlife "anchor" honouring `mustIncludeWildlifeIds` (or, if none, every environment-valid species weighted by intention affinity — amphibians for wildlife, low-bioload shoalers for sustainability, high-`accentHex`-contrast for aesthetic).
2. **Expand.** Each step adds one element: a companion (from §7 Step 6 pool), a plant (Step 5 pool), a substrate, or a feature — only additions that keep `viable === true` and bioload ≤ 90%.
3. **Beam.** Keep top 12 states by `fitness().total` per depth; depth limit 10 additions; stop early when marginal fitness gain < 1.5 for two consecutive depths.
4. **Diversify.** Final ranking applies a similarity penalty (Jaccard distance on entity-id sets, −up to 20 pts) so the 3 returned candidates are meaningfully different, not three shuffles of the same build.
5. **Honour the brief.** `mustExclude*` filters the pools; `maintenanceEffort: 'minimal'` doubles the effort weight; `biodiversityFocus` triples the anchor weight of those categories; `visualStyle` maps to small aesthetic-axis modifiers (wild → marginal/bog plant bonus; manicured → slow-growth bonus; minimalist → −5 per entity beyond 6 species).

Performance budget: full 3-candidate generation **< 150 ms** on a mid-range laptop. The catalogue is small (≤24×18×6×8); this is comfortably within budget but profile it — if exceeded, reduce beam width before anything else.

### A5.3 Conflict repair (`engine/repair.ts`, F5)

`repair(config): RepairPlan[]` — for a non-viable config, enumerate single edits (remove one species; substitute one species with the highest-fitness water-compatible alternative of the same category; raise a count to `minGroupSize`), score each resulting config with `fitness()`, return the top 3 plans. Multi-edit search is out of scope — single edits resolve every conflict class in v1.0's table.

---

## A6. Tier 2 — LLM Integration Contracts

### A6.1 API mechanics

- Endpoint: `POST https://api.anthropic.com/v1/messages`, model `claude-sonnet-4-6`, called with `fetch` from `provider.ts` (no API key — handled by the artifact host).
- **Structured tasks (F2, F4 what-if extraction) use forced tool-use as JSON mode:** define a single tool whose `input_schema` is the JSON Schema generated from the zod schema (`zod-to-json-schema` at build time, inlined), and set `tool_choice: { type: "tool", name: "emit" }`. The tool input *is* the structured answer. This is strictly more reliable than "respond only in JSON" prompting.
- **Prose tasks (F3 narration, F4 answers) use streaming** (`stream: true`, SSE) so text appears within ~400 ms; render into the panel incrementally.
- Hard timeout 12 s structured / 20 s streaming; one automatic retry on network error; then degrade per A1.4.

### A6.2 Context digests (`ai/context.ts`)

Never send raw seed-data files. Three compact builders, each with a token ceiling:

- `catalogueDigest(env)` — one line per entity, ids + the fields the task needs: `white-cloud-minnow|fish|pH6.0-8.0|t14-22|shoal6|bio1|eats:abstract:biofilm,wl:daphnia`. ≤ 2 000 tokens. Cache the string per environment.
- `engineFactsDigest(recSet)` — the computed `RecommendationSet` flattened to labelled facts: conflicts, water target, accepted items with their fired reason-template keys. This is the *only* factual source F3 may narrate from.
- `snapshotDigest(snapshot, config)` — current sim day, season, per-species activity, growth percentages. ≤ 400 tokens.

### A6.3 Prompt contracts (summarised; full text lives in `ai/prompts/`)

**F2 — brief intake** (system prompt essence):
> You convert a user's free-text description of their desired pond/tank into a `DesignBrief`. You may ONLY reference ids from the catalogue digest provided. If the user names a species not in the catalogue, find the closest catalogue match and put the original phrase in `unparsed` if no reasonable match exists. Never invent ids. Do not give advice; extract constraints only.

Plus 3 few-shot pairs covering: a vague brief, a brief naming an out-of-catalogue species ("I want axolotls" → unparsed), and a contradictory brief ("self-cleaning tank with twenty goldfish" → constraints captured faithfully; contradiction is the engine's job to surface, not the model's).

**F3 — narration**: input = `engineFactsDigest` + intention + the group being narrated; instruction: "Write 2–3 sentences explaining this group's role in THIS ecosystem. Use only the supplied facts; if a fact isn't supplied, don't claim it. Warm, nature-documentary register. No lists, no headers." Rendered under an `AIBadge` ("AI summary") with the original templated bullets still available behind a "show details" toggle — the deterministic bullets are never deleted.

**F4 — Ask the Ecologist**: system prompt = role ("you are the resident ecologist for this specific simulated ecosystem"), `catalogueDigest`, `engineFactsDigest`, `snapshotDigest`, last 6 chat turns, and a tool named `run_what_if` with schema `{ addWildlife?: {id, count}[], removeWildlifeIds?: string[], addPlantIds?: string[] }`. **Agentic loop, max 2 tool rounds:** when the model calls `run_what_if`, the client applies the delta to a *copy* of the config, runs `detectConflicts` + `fitness`, returns the results as the tool result, and the model composes its answer from them. This is how "what happens if I add koi?" gets a true answer (the engine's) in the model's voice. Out-of-scope questions (general world knowledge, medical, off-topic) → the prompt instructs a one-line redirect back to the ecosystem.

**F5 — repair phrasing**: input = top `RepairPlan`s with before/after fitness; output = one sentence per plan presenting the choice neutrally. Buttons that apply the plan are wired to the deterministic `RepairPlan`, never to parsed model text.

### A6.4 Grounding gate (`ai/ground.ts`) — runs on every structured response

1. zod-parse against the task schema → fail = `invalid-json`.
2. Extract every id-typed field; check against `byId` lookups → unknown ids collected.
3. If unknown ids exist: **one repair round-trip** — re-prompt with "These ids do not exist: […]. Re-emit using only catalogue ids or move the concept to `unparsed`." Second failure = `grounding-failed` → degrade.
4. Clamp numerics (volume to preset range, counts to 1–50), drop unknown object keys, strip markdown from prose fields.
5. Log every gate action to a dev-visible `aiAuditLog` in the store (request hash, latency, repairs, verdict) — this is the debugging surface for the whole AI layer.

### A6.5 Cost & latency controls

- `cache.ts`: sessionStorage memo on `hash(task + system + user)`; identical regenerate clicks are free.
- F3 narrations fire lazily per group on first expand, not all four upfront.
- F4 context digests are rebuilt only when `simDays` crosses a season boundary or config changes.
- Per-session soft cap: 40 LLM calls; beyond it, surface "AI assistant is resting — deterministic mode" and degrade. Prevents excessive API usage.

---

## A7. UI Flow Changes

### Screen 2 (Intention) — new exit fork

Below the three intention cards, a divider and a **BriefInput**: a textarea ("Describe what you're imagining — optional") with placeholder *"e.g. a low-effort wildlife pond that attracts frogs and dragonflies, looks a bit wild"*, plus two CTAs: **"Design it for me ✨"** (→ AutoDesign screen; works with or without text — without text it runs F1 from intention alone) and the existing "Browse wildlife →" (unchanged manual path). When AI is toggled off, the textarea hides and the button relabels to "Suggest a design" (Tier 1 only) — the fork never disappears.

### New Screen 2.5 — AutoDesign

- Header: the parsed `DesignBrief` rendered as removable constraint chips ("🐸 amphibian focus", "🔧 minimal effort", "🚫 no goldfish"); `unparsed` phrases shown muted with "couldn't act on this". Editing chips re-runs the optimiser instantly (Tier 1, no LLM round-trip).
- Three **CandidateCards** side by side: static mini-canvas render (reuse Screen 4's `renderOnce`), headline, fitness donut with the six axes, species/plant chip list, **TradeoffTable** bullets. One card pre-selected (highest fitness).
- Actions per card: **"Use this design →"** (loads it as the accepted config and jumps to Screen 4 with everything pre-accepted, where the user can still tweak) and "Customise from here" (loads wildlife into Screen 3 selections instead).
- Footer: "🎲 Regenerate" (re-rolls the optimiser sub-seed) and "Skip — I'll build manually".
- Breadcrumb shows this as step "3a · Auto-design"; the manual catalogue remains step 3. Back from Screen 4 returns to whichever path was used.

### Screen 4 (Recommendations) — F3 + F5

Each rec group header gains an AI narrative paragraph (streamed, `AIBadge`, "show details" reveals the v1.0 bullets). The `ConflictBanner` gains up to three **repair plan buttons** ("Swap goldfish → white clouds · fitness 41→78") sourced from `repair.ts`, with F5 phrasing above them when AI is on.

### Screen 5 (Simulation) — F4

A collapsible right-side **EcologistPanel** (320 px, toggled by a 🪶 button): chat thread, suggestion chips seeded contextually ("Why is the frog dormant?" appears in winter), what-if answers render the `whatIf` delta as a small before/after fitness chip. Panel hidden when the user has toggled AI off.

### Global

A header **AIToggle** (sparkle icon): off / on — a user preference, not a key gate. `OfflinePill` appears inline wherever a network degrade occurred, with a retry affordance. Every AI-authored sentence in the product carries the `AIBadge`; deterministic content never does — users can always tell which is which.

---

## A8. Failure Modes & Privacy

| Failure | Behaviour |
|---|---|
| AI toggled off | Tier-1-only experience: AutoDesign runs (templated headlines/tradeoffs), F3 shows v1.0 bullets, F4 panel hidden, F5 shows repair buttons without prose. |
| Timeout / network | `OfflinePill` + automatic Tier-1 fallback for that surface; retry button. |
| `grounding-failed` (2× bad ids) | Treat as timeout; additionally log to `aiAuditLog`. |
| Brief is gibberish | `DesignBrief` comes back near-empty with everything in `unparsed`; AutoDesign still runs from intention alone and the chips area says "I used your intention — couldn't read specifics." |
| Hostile brief (prompt injection in textarea) | The grounding gate is the defence: whatever the model emits, only schema-valid catalogue-id output survives, and prose surfaces are capped at their token ceilings. No AI output ever executes, routes, or mutates state directly. |

Privacy note (surface in a small info tooltip on the AIToggle): briefs and chat messages are sent to the Anthropic API when AI is on; nothing else leaves the device; no telemetry.

---

## A9. Build Order Addendum (continues v1.0's step 12)

13. **Fitness function.** `engine/fitness.ts` + intention weight table. Dev-validate: print `FitnessReport` for the three Step-5 reference configs; hand-check that the wildlife pond beats the betta tank on biodiversity and loses on effort.
14. **Optimiser.** `optimizer.ts` beam search + diversity penalty + brief modifiers. Add a dev route `?optbench=1` that generates candidates for all 6 (environment × intention) pairs and prints fitness + timing; enforce the 150 ms budget here.
15. **AutoDesign screen, Tier 1 only.** Screen 2.5 with templated headlines/tradeoffs, candidate cards, regenerate, both exit paths. Ship-quality *before any network code exists*.
16. **AI plumbing.** `provider.ts` (plain fetch, no key), `schemas.ts` (zod), `context.ts` digests, `ground.ts` gate with repair round-trip, `cache.ts`, `AIToggle` preference, `aiAuditLog` dev panel.
17. **F2 brief intake.** Prompt + few-shots, constraint chips with `unparsed` surfacing, chip-edit re-runs. Test the three few-shot classes against the live model via the audit panel.
18. **F3 narration.** Streaming render, lazy per-group firing, `AIBadge` + details toggle.
19. **F5 repair.** `repair.ts` plans + banner buttons (Tier 1), then AI phrasing on top.
20. **F4 Ecologist.** Panel UI, digests, `run_what_if` agentic loop (max 2 rounds), contextual suggestion chips, what-if fitness chips.
21. **Degradation pass.** Pull the key, kill the network mid-stream, feed hostile briefs and out-of-catalogue species; verify every row of the A8 table behaves as written and zero raw model errors reach the UI.

**Addendum definition of done:** with AI toggled off, a user clicks "Suggest a design" and gets three coherent, conflict-free, fitness-ranked ecosystems in under 150 ms. With AI on, they type "wild low-effort pond for frogs, no fish", watch the brief become chips, pick a narrated candidate, ask the Ecologist "what if I add koi?", and get an answer whose numbers came from the engine — and at no point can the model name a species that isn't in the catalogue.
