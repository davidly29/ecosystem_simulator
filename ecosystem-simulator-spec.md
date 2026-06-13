# EcoTank — Pond & Fish Tank Ecosystem Simulator

**Application Specification & Architecture Document**
Version 1.0 — intended as a complete, unambiguous build brief for an AI developer. Where a decision could go multiple ways, this document picks one. Follow it.

---

## 1. Tech Stack — Choice & Justification

### The decision

| Layer | Choice | Version pin |
|---|---|---|
| Framework | **React 18** (function components + hooks only) | ^18.3 |
| Language | **TypeScript, strict mode** | ^5.4 |
| Build tool | **Vite** | ^5.x |
| State | **Zustand** (single store, sliced) | ^4.5 |
| Rendering | **Raw HTML5 Canvas 2D API** — no rendering library | n/a |
| Styling (UI chrome) | **Tailwind CSS** | ^3.4 |
| Animation utility | **None** — custom rAF loop + easing functions (~60 lines) | n/a |
| Backend | **None.** Fully static SPA. All data ships as TypeScript modules. | n/a |

### Why React + Vite

The app is two things glued together: a component-driven wizard/catalogue UI (environment picker, intention picker, wildlife cards, recommendation panels) and a single imperative canvas. React is the strongest fit for the first; the second deliberately *escapes* React (see §5). Vite gives instant HMR, first-class TS, and zero config. Vue or Svelte would also work, but React's ecosystem of typed component patterns and the sheer volume of training-data familiarity for an AI developer makes it the lowest-risk choice. **Do not use Next.js** — there is no server, no routing complexity beyond 5 screens, and SSR is actively harmful for a canvas app.

### Why raw Canvas 2D, not SVG, not PixiJS

- **SVG** is rejected for the simulation view: dozens of fish, swaying plant fronds, and a rippling water surface mean re-computing many DOM attributes per frame. SVG DOM mutation at 60fps with 100+ nodes janks on mid-range hardware. (SVG *is* used for static UI icons.)
- **PixiJS / Konva** are rejected: PixiJS is WebGL-backed and overkill (a 400KB dependency for soft gradients and ~150 sprites), Konva's scene-graph abstraction fights the painter's-algorithm layering we want. The brief demands lightweight; the entire renderer in this spec is ~800 lines of hand-rolled Canvas code with zero dependencies, and Canvas 2D comfortably handles this entity count at 60fps.
- **Procedural vector drawing, no image assets.** Every fish, plant, and substrate texture is drawn with `Path2D`, gradients, and bezier curves. This guarantees the "nature-documentary infographic" look, makes seasonal recolouring trivial (just change fill params), and keeps the bundle asset-free.

### Why Zustand

Redux is ceremony-heavy for this scale; React Context re-renders too broadly when the timeline slider updates 60×/sec. Zustand allows the canvas loop to read state **transiently** (`store.getState()` inside rAF, no React re-render) while UI components subscribe selectively. This split is load-bearing for performance — treat it as a hard requirement.

---

## 2. Data Model — TypeScript Interfaces

All entities live in `src/data/types.ts`. Seed data lives in sibling files (`wildlife.ts`, `plants.ts`, `substrates.ts`, `features.ts`) as typed const arrays. **Every numeric range is a `[min, max]` tuple. Every cross-entity reference is by string `id`, never object reference.**

```ts
// ───────────────────────── Core shared types ─────────────────────────

export type EnvironmentType = 'pond' | 'tank';
export type Intention = 'sustainability' | 'wildlife' | 'aesthetic';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** Inclusive numeric range. */
export type Range = readonly [min: number, max: number];

export interface WaterParams {
  ph: Range;                  // e.g. [6.5, 7.8]
  tempC: Range;               // tolerated water temperature
  hardnessDGH: Range;         // general hardness, degrees
  minDepthCm: number;         // minimum water depth the species needs
  flow: 'still' | 'low' | 'moderate';
}

// ───────────────────────── Wildlife ─────────────────────────

export type WildlifeCategory = 'fish' | 'amphibian' | 'invertebrate' | 'bird';
export type Diet = 'herbivore' | 'omnivore' | 'carnivore' | 'detritivore' | 'insectivore';
export type SwimZone = 'surface' | 'mid' | 'bottom' | 'edge'; // edge = pond margins/birds

export interface WildlifeEntity {
  id: string;                       // kebab-case, e.g. 'white-cloud-minnow'
  name: string;
  latinName: string;
  category: WildlifeCategory;
  environments: EnvironmentType[];  // which environments it may appear in
  water: WaterParams;
  diet: Diet;
  foodSourceIds: string[];          // ids of plants OR wildlife it eats (prefix-typed: 'plant:duckweed', 'wl:daphnia', 'abstract:biofilm')
  companionIds: string[];           // explicitly good co-habitants
  threatIds: string[];              // wildlife it preys on or is preyed on by (symmetric data — encode both directions)
  minGroupSize: number;             // 1 = solitary ok; 6 = shoaling species
  adultSizeCm: number;
  bioloadUnits: number;             // abstract waste-production score, 1 = one small minnow
  swimZone: SwimZone;
  seasonalBehaviour?: Partial<Record<Season, 'dormant' | 'breeding' | 'active' | 'absent'>>; // 'absent' for migratory birds
  sprite: SpriteSpec;               // see §5
  description: string;              // 1–2 sentence catalogue blurb
}

// ───────────────────────── Plants ─────────────────────────

export type PlantZone = 'submerged' | 'floating' | 'marginal' | 'bog' | 'carpet';
export type LightNeed = 'low' | 'medium' | 'high';

export interface PlantEntity {
  id: string;
  name: string;
  latinName: string;
  environments: EnvironmentType[];
  zone: PlantZone;
  light: LightNeed;
  ph: Range;
  tempC: Range;
  substrateIds: string[];           // substrates it can root in; empty = floating, no substrate needed
  compatibleWildlifeIds: string[];  // wildlife that benefits (shelter/food/spawning)
  incompatibleWildlifeIds: string[];// wildlife that destroys it (e.g. koi vs. soft-stemmed plants)
  oxygenationScore: 0 | 1 | 2 | 3;  // 3 = strong oxygenator (hornwort)
  filtrationScore: 0 | 1 | 2 | 3;   // nutrient uptake / water-polishing value
  growthRate: 'slow' | 'medium' | 'fast';
  matureHeightCm: number;
  seasonalPalette: Record<Season, string>; // hex colour per season, drives rendering
  sprite: SpriteSpec;
  description: string;
}

// ───────────────────────── Substrate & habitat features ─────────────────────────

export interface SubstrateType {
  id: string;                        // 'aquatic-soil' | 'sand' | 'pea-gravel' | 'clay-loam' | 'bare' | 'aqua-soil-capped'
  name: string;
  environments: EnvironmentType[];
  phEffect: -1 | 0 | 1;              // lowers / neutral / raises pH
  plantAnchorQuality: 0 | 1 | 2 | 3; // how well rooted plants hold
  burrowFriendly: boolean;           // for loaches, crayfish, tadpoles
  colour: string;                    // base render hex
  textureSeed: number;               // deterministic speckle pattern seed
  description: string;
}

export interface HabitatFeature {
  id: string;                        // 'driftwood' | 'rock-pile' | 'basking-log' | 'shallow-shelf' | ...
  name: string;
  environments: EnvironmentType[];
  benefitsWildlifeIds: string[];     // who needs it (newts need exit ramps, etc.)
  requiredFor: string[];             // wildlife ids for which this is MANDATORY, not optional
  sprite: SpriteSpec;
  description: string;
}

// ───────────────────────── User configuration & simulation ─────────────────────────

export interface EcosystemConfig {
  environment: EnvironmentType;
  intention: Intention;
  volumeLitres: number;              // tank: 50–500; pond: 1000–20000 (slider presets)
  selectedWildlife: Array<{ wildlifeId: string; count: number }>;
  acceptedRecommendations: {
    substrateId: string | null;
    plantIds: Array<{ plantId: string; count: number }>;
    companionIds: Array<{ wildlifeId: string; count: number }>;
    featureIds: string[];
  };
  seed: number;                      // master RNG seed — fixed at config creation, makes the whole sim deterministic
}

export interface SimulationState {
  /** Simulation time in days since setup, fractional. Driven by timeline slider / play button. */
  simDays: number;
  playing: boolean;
  playbackSpeed: 1 | 7 | 30;         // days per real second when playing
  rangeDays: 7 | 30 | 90 | 365;      // visible timeline window
}

// ───────────────────────── Recommendation output ─────────────────────────

export type Severity = 'required' | 'recommended' | 'optional';

export interface RecommendationItem<T extends string = string> {
  targetId: T;
  count?: number;
  severity: Severity;
  score: number;                     // 0–100, drives sort order
  reasons: string[];                 // human-readable bullet strings, templated (see §7)
}

export interface RecommendationSet {
  viable: boolean;                   // false if hard conflicts exist
  conflicts: ConflictReport[];
  waterTarget: { ph: Range; tempC: Range; hardnessDGH: Range }; // intersected envelope
  substrate: RecommendationItem[];
  plants: RecommendationItem[];
  companions: RecommendationItem[];
  features: RecommendationItem[];
  maintenanceTips: string[];
}

export interface ConflictReport {
  kind: 'predation' | 'water-incompatible' | 'depth' | 'environment' | 'group-size' | 'bioload';
  wildlifeIds: string[];
  message: string;                   // e.g. "Goldfish will eat cherry shrimp."
  resolution: string;                // e.g. "Remove one of the two, or add dense carpet plants for shrimp cover (partial mitigation)."
}
```

### Seed data scope (mandatory minimums)

The developer must author this catalogue. Keep blurbs short; accuracy at hobbyist level is sufficient.

- **Wildlife: 24 entries.** Tank: white cloud minnow, neon tetra, guppy, betta, corydoras, otocinclus, cherry shrimp, amano shrimp, nerite snail, ramshorn snail, dwarf gourami, goldfish (fancy). Pond: koi, common goldfish, golden orfe, sticklebacks, common frog, smooth newt, dragonfly larvae, pond snail, daphnia, water boatman, mallard duck, grey heron (threat-only entry — appears as a `threatIds` reference and a "deterrence" maintenance tip, never recommendable).
- **Plants: 18 entries.** Tank: java fern, anubias, hornwort, duckweed, amazon sword, cryptocoryne, dwarf hairgrass, java moss, water wisteria. Pond: water lily, marsh marigold, hornwort (shared id, both environments), water mint, flag iris, oxygenating elodea, frogbit, water forget-me-not, pickerel weed.
- **Substrates: 6 entries** as listed in the `SubstrateType` id comment.
- **Habitat features: 8 entries.** Driftwood, rock pile/cave, basking log, shallow shelf/beach ramp, floating platform, leaf litter, spawning brush, pond netting (heron defence).

---
## 3. Application Architecture — Module Map & Component Tree

### Module map (src/)

```
src/
├── main.tsx                    // Vite entry, mounts <App/>
├── App.tsx                     // screen router (simple state machine, no react-router)
│
├── data/                       // ── PURE DATA, zero imports from app code ──
│   ├── types.ts                // all interfaces from §2
│   ├── wildlife.ts             // export const WILDLIFE: WildlifeEntity[]
│   ├── plants.ts
│   ├── substrates.ts
│   ├── features.ts
│   └── index.ts                // lookup maps: byId<T>(id), getWildlife(id) etc. (throws on miss)
│
├── engine/                     // ── PURE FUNCTIONS, no React, no canvas, fully unit-testable ──
│   ├── recommend.ts            // buildRecommendations(config): RecommendationSet  (§7)
│   ├── conflicts.ts            // detectConflicts(config): ConflictReport[]
│   ├── scoring.ts              // scorePlant(), scoreCompanion(), intention weight tables
│   └── bioload.ts              // capacity model: litres → max bioloadUnits
│
├── sim/                        // ── PURE simulation maths, no React ──
│   ├── clock.ts                // simDays → { season, dayOfYear, seasonBlend } (§6)
│   ├── growth.ts               // plant size/population curves over simDays (§6)
│   ├── rng.ts                  // mulberry32 seeded PRNG + hash helpers
│   └── ecosystemSnapshot.ts    // (config, simDays) → RenderSnapshot: the ONE struct the renderer consumes
│
├── render/                     // ── Canvas. Imperative. React-free except the host component ──
│   ├── Renderer.ts             // class: owns ctx, layers, rAF loop, resize/DPR handling
│   ├── layers/
│   │   ├── background.ts       // sky/room, above-water scenery (pond) or cabinet (tank)
│   │   ├── waterBody.ts        // water gradient, glass walls (tank) / earth banks (pond)
│   │   ├── substrateLayer.ts   // speckled bed, cached to offscreen canvas
│   │   ├── plantLayer.ts       // procedural plants with sway
│   │   ├── wildlifeLayer.ts    // sprites + steering behaviour
│   │   ├── surfaceLayer.ts     // ripple line, ducks, floating plants
│   │   └── overlayLayer.ts     // hover highlights, labels, season vignette
│   ├── sprites/                // drawFish(ctx, spec, t), drawFrog(...), drawPlant(...) — pure draw fns
│   └── easing.ts               // lerp, smoothstep, easeInOutCubic, oscillators
│
├── state/
│   └── store.ts                // Zustand store: { config, simulation, screen, actions }
│
└── components/                 // ── React UI chrome ──
    ├── screens/
    │   ├── EnvironmentScreen.tsx
    │   ├── IntentionScreen.tsx
    │   ├── WildlifeCatalogueScreen.tsx
    │   ├── RecommendationScreen.tsx
    │   └── SimulationScreen.tsx
    ├── catalogue/  (WildlifeCard, CategoryTabs, SelectionTray, CountStepper)
    ├── recommendations/ (RecGroup, RecCard, ConflictBanner, WaterTargetGauge)
    ├── simulation/ (CanvasHost, TimelineSlider, SeasonBadge, PlaybackControls, RangePicker, InspectorPopover)
    └── common/ (Button, Stepper/Breadcrumb, Pill, Tooltip)
```

### Dependency rules (enforce mentally; violations are bugs)

1. `data/` imports nothing. `engine/` and `sim/` import only `data/`. `render/` imports `data/` + `sim/`. `components/` may import everything. **Nothing imports `components/`.**
2. The renderer never reads the Zustand store directly except via `store.getState()` inside its rAF tick (transient read). React never touches the canvas context.
3. `ecosystemSnapshot.ts` is the single contract between simulation logic and rendering. The renderer receives a `RenderSnapshot` and draws it — it computes no ecology itself.

```ts
export interface RenderSnapshot {
  environment: EnvironmentType;
  season: Season;
  seasonBlend: number;            // 0–1 progress to next season, for colour lerping
  waterTintHex: string;
  plants: Array<{ plantId: string; x: number; growth01: number; instanceSeed: number }>;
  wildlife: Array<{ wildlifeId: string; count: number; activity: 'active'|'dormant'|'breeding'|'absent' }>;
  substrateId: string | null;
  featureIds: string[];
  simDays: number;
}
```

### Screen routing

A 5-state machine in the store: `screen: 'environment' | 'intention' | 'catalogue' | 'recommendations' | 'simulation'`. Linear forward flow with a breadcrumb stepper allowing back-navigation; going back preserves all selections. No URL routing — this is a single-session tool.

---

## 4. Screen-by-Screen UI Flow

Global frame: top bar with app name + breadcrumb stepper (1 Environment → 2 Intention → 3 Wildlife → 4 Recommendations → 5 Simulate). Desktop-first, min sensible width 1024px; below that, panels stack vertically. Palette: backgrounds `#F4F1E8` (warm paper), water blues `#7FB5C9→#2E5F74`, plant greens `#5E8C5A/#8FBC8F`, earth `#8B6F47/#C9A876`, text `#2B3A33`.

### Screen 1 — Environment

Two large side-by-side illustrated cards (each ~40% viewport width, procedurally drawn SVG thumbnails): **Outdoor Pond** | **Indoor Fish Tank**. One-line subtitle each ("A living garden ecosystem, open to the sky" / "A controlled aquatic world on your desk"). Below the chosen card, a **volume slider** appears with environment-appropriate presets (Tank: 50 / 120 / 250 / 500 L; Pond: 1 000 / 4 000 / 10 000 / 20 000 L). CTA: "Choose your inhabitants →" enabled once both are set.

### Screen 2 — Intention

Three cards in a row: **Self-Sustaining** (closed-loop icon — "Minimise feeding & maintenance"), **Wildlife Habitat** (frog icon — "Maximise biodiversity & native species"), **Aesthetic Showcase** (lily icon — "Prioritise colour, form & visual drama"). Single-select, card border highlights on selection. Small caption: "This shapes which plants and companions we recommend." CTA: "Browse wildlife →".

### Screen 3 — Wildlife Catalogue

Layout: left 75% = card grid; right 25% = sticky **Selection Tray**.
- Top: category tabs (Fish / Amphibians / Invertebrates / Birds — Birds tab hidden for tanks). Search box.
- Cards: 180px wide, procedural sprite thumbnail on soft circle background, name, latin name in italic small caps, 3 stat pills (pH range, temp range, min group). Click toggles selection; selected cards get a count stepper (initialised to `minGroupSize`).
- Cards incompatible with the chosen environment are not shown. Cards that **hard-conflict** with current selections (predation or zero pH/temp overlap) grey out with a ⚠ tooltip explaining why — visible but unselectable. This is live conflict feedback before the recommendation step.
- Selection Tray: thumbnails + counts, running **bioload meter** (green/amber/red bar vs. volume capacity), "Analyse my ecosystem →" CTA (enabled with ≥1 selection).

### Screen 4 — Recommendations

Layout: left 60% = layered recommendation stack; right 40% = live mini-preview canvas (static render of current accepted set, no animation loop — single draw per change).
- Top: **WaterTargetGauge** — three horizontal range bars (pH / temp / hardness) showing each species' band and the intersected target band in bold. If intersection is empty → red **ConflictBanner** listing `ConflictReport`s with resolution text and one-click "Remove X" actions.
- Four collapsible groups in fixed order: **① Substrate** (radio choice — exactly one), **② Plants**, **③ Companion species**, **④ Habitat features**. Each `RecCard`: sprite, name, severity badge (Required = rust red, Recommended = amber, Optional = grey), reason bullets, count stepper, Accept/Skip toggle. "Required" items are pre-accepted and need an explicit "skip anyway" with a warning.
- Bottom: **Maintenance tips** accordion (plain text list).
- CTA: "Build & simulate →" (disabled while `viable === false`).

### Screen 5 — Simulation

- Canvas fills viewport minus a 96px bottom control bar. 16:7 aspect, letterboxed.
- Bottom bar: ▶/⏸ play toggle · playback speed (1d/s, 7d/s, 30d/s) · **TimelineSlider** (scrubbable, tick marks at weeks or months depending on range) · range picker (1 W / 1 M / 3 M / 1 Y) · **SeasonBadge** (icon + "Day 142 · Summer") — season UI hidden for tanks, which show "Week 20" and growth only.
- Hover any plant/creature → soft outline + name label; click → **InspectorPopover** with its stats and current state ("Hornwort — 62% grown, oxygenating").
- "← Edit ecosystem" returns to Screen 4 with state intact.

---
## 5. Canvas Rendering Approach

### Canvas setup

One visible `<canvas>` inside `CanvasHost.tsx`. The component mounts a `Renderer` instance in `useEffect`, passes it the canvas element, and disposes on unmount. Handle `devicePixelRatio`: set `canvas.width = cssWidth * dpr`, scale ctx by `dpr` once, draw in CSS-pixel coordinates. Use a fixed **virtual coordinate space of 1600 × 700 units** and a single uniform scale transform to fit — all layout maths in the codebase uses virtual units, never pixels.

### Scene layout (virtual units)

- **Tank:** glass rectangle inset 80u from each side; water surface at y=120; substrate band y=560–620; cabinet wood below; soft room-wall gradient behind.
- **Pond:** ground line at y=200 with grassy banks sloping into the water; water surface y=230; pond bed is an asymmetric curve (deep zone left, shallow shelf right at y≈480 — the shelf is where marginal plants and amphibian ramps render); sky gradient above with season-tinted light.

### Layer pipeline (painter's algorithm, drawn back→front every frame)

1. **background** — sky/room. Static per (environment, season): cached to an offscreen canvas, invalidated only when season crosses a boundary.
2. **waterBody** — vertical gradient `waterTintHex` light→dark with depth; 6% white overlay band just under the surface for light scatter. Tank: 3u glass-edge strokes with specular highlight line.
3. **substrateLayer** — filled bed shape in substrate `colour`, speckled with 300 deterministic dots from `mulberry32(textureSeed)`. Cached offscreen; invalidated on substrate change only.
4. **plantLayer** — each plant instance drawn procedurally (see sprites below), positioned by `x`, scaled by `growth01`, animated by sway.
5. **wildlifeLayer** — moving sprites with steering behaviour (below).
6. **surfaceLayer** — the water line itself: a polyline of 40 points whose y = `surfaceY + 3·sin(x·0.013 + t·1.7) + 1.5·sin(x·0.031 − t·2.3)` (two summed sines = organic ripple). Floating plants (duckweed clusters, lily pads, frogbit) ride this line. Ducks render here for ponds.
7. **overlayLayer** — hover outlines, labels, and a seasonal vignette: winter adds a 8% cool blue full-canvas tint, autumn a 5% warm amber one (lerped via `seasonBlend`).

### Procedural sprites

`SpriteSpec` (referenced in §2) parameterises shared drawing routines rather than per-species art:

```ts
export interface SpriteSpec {
  kind: 'fish' | 'shrimp' | 'snail' | 'frog' | 'newt' | 'larva' | 'duck' | 'plantStalks' | 'plantRosette' | 'plantFloating' | 'plantCarpet' | 'feature';
  bodyHex: string; accentHex: string;
  sizeU: number;                 // body length / height in virtual units at adult size
  params: Record<string, number>; // kind-specific: finSize, tailFork, stalkCount, leafWidth, padCount...
}
```

`drawFish(ctx, spec, t, facing)`: body = two mirrored quadratic beziers; tail = triangle whose tip x-offset oscillates `sin(t·6 + phase)·sizeU·0.15` (tail-beat); eye dot; dorsal fin arc; accent stripe. One routine renders every fish species credibly via params. Equivalent param-driven routines for each `kind`. **No bitmap assets anywhere.**

### Wildlife motion (cheap steering, not physics)

Each rendered creature instance holds `{x, y, vx, vy, phase}` in renderer-local state (not in the store). Per tick:
- Target a slowly wandering point inside its `swimZone` band (zone bands: surface y∈[surface+10, surface+60]; mid the middle 50%; bottom within 60u of substrate). Wander point re-rolls every 4–9 s via seeded RNG.
- `v += (target − pos)·0.0015; v *= 0.98; clamp |v| ≤ speedMax` (speedMax ∝ sizeU). Flip `facing` with hysteresis when vx changes sign for >0.5 s to avoid jitter.
- Shoaling species (minGroupSize ≥ 6) share one wander point per group + per-fish offset — instant convincing schooling.
- `dormant` activity: creature rests at substrate, motion amplitude ×0.1, opacity 0.8. `absent` (migratory/winter): not drawn.

### Performance rules (hard requirements)

- Single rAF loop owned by `Renderer`. Pause the loop entirely when the simulation screen is not active.
- Offscreen-canvas caching for layers 1 and 3 as specified.
- Entity ceiling: render at most 40 individuals per species (label "×120" in inspector if logical count exceeds rendered count); total sprite budget ≤ 150.
- No `shadowBlur` (it is a per-draw Gaussian — catastrophic for 60fps). Fake glow with pre-blurred radial gradients.
- Allocate zero objects per frame in hot paths: reuse instance arrays, mutate in place.

---

## 6. Animation System Design

### Two clocks, one loop

There are exactly two time domains, advanced inside the single rAF tick:

1. **Ambient time `t`** (seconds of real time, always running while the sim screen is visible) — drives ripples, tail-beats, plant sway, idle wandering. Never pauses with playback; the world should feel alive even when the timeline is paused.
2. **Simulation time `simDays`** (the timeline) — drives growth, seasons, populations, palette. Advanced only when `playing`: `simDays += dt · playbackSpeed`, clamped to `[0, rangeDays]`. The slider writes `simDays` directly when scrubbed (and sets `playing = false`).

Per tick: `renderer` reads `{config, simulation}` via `store.getState()`, calls `ecosystemSnapshot(config, simDays)`, then draws all layers with `(snapshot, t)`. Snapshot computation is memoised on `Math.floor(simDays * 4)` (re-derived 4×/sim-day) — drawing is per-frame, ecology is not.

### Season model (ponds only)

`simDays` maps to a day-of-year starting at **April 1** (spring setup — deliberate: a 1-week view shows spring establishment, a 1-year view crosses all four seasons). `clock.ts` returns `{season, seasonBlend}` where blend ramps 0→1 across the final 15 days of each season; every seasonal quantity (sky hue, water tint, plant `seasonalPalette`, vignette) is `lerpColor(current, next, smoothstep(seasonBlend))` — no popping. Tanks: season fixed to `summer`, palettes static, growth still applies.

### Growth curves

Plant growth is logistic, deterministic per instance:

```
growth01(d) = 1 / (1 + e^(−k·(d − d₅₀)))
  fast:   k=0.10, d₅₀=25   (≈ full at 8 weeks)
  medium: k=0.05, d₅₀=55
  slow:   k=0.028, d₅₀=95
```

Each instance jitters `d₅₀ ±15%` via `mulberry32(config.seed ^ hash(instanceId))` so beds fill in organically. Winter (pond): deciduous plants (`seasonalPalette.winter` near-brown) render at `growth01 · 0.35` and regrow in spring; evergreens (hornwort, moss) persist. Fast floating plants (duckweed) also scale **count**: rendered cluster count = `round(baseCount · (0.5 + growth01 · 1.5))`, capped, conveying population spread.

### Population & behaviour over time

- Wildlife `seasonalBehaviour` drives the `activity` flag in the snapshot: frogs `dormant` in winter (resting at pond bottom), `breeding` in spring (paired movement + spawn-dot clusters drawn in shallows), mallards `absent` in winter.
- Shoaling fish counts grow subtly with sim time when the intention is `sustainability` and a `breeding`-supporting plant (java moss, spawning brush) is accepted: +20% rendered count after day 90. This is a visual flourish, not a population model — keep it to this one rule.

### Easing & oscillator library (`render/easing.ts`)

`lerp`, `lerpColor(hexA, hexB, t)`, `smoothstep`, `easeInOutCubic`, and `osc(t, freq, phase) = sin(2πf·t + φ)`. Plant sway = rotate each stalk segment by `osc(t, 0.25, x·0.01) · 2.5°`, amplitude increasing toward the tip (multiply by segment index / segment count). That single rule produces convincing underwater motion.

---

## 7. Recommendation Engine Logic

All in `engine/`, pure and synchronous. Entry point:

```ts
buildRecommendations(config: EcosystemConfig): RecommendationSet
```

### Step 1 — Conflict detection (`conflicts.ts`)

Evaluate in order; collect all (don't short-circuit):

| Check | Rule | Severity |
|---|---|---|
| environment | species `environments` excludes config environment | hard |
| predation | any selected pair where A ∈ B.threatIds | hard (resolution may downgrade: if a dense `carpet`/moss plant is later accepted, message notes "partial mitigation" but conflict stands unless removed) |
| water-incompatible | pairwise intersection of `ph`/`tempC`/`hardnessDGH` ranges is empty | hard |
| depth | max(`minDepthCm`) > depth implied by volume preset (lookup table: 50L→25cm … 20000L→120cm) | hard |
| group-size | selected count < `minGroupSize` | soft → auto-fix: raise count, emit notice |
| bioload | Σ(count·bioloadUnits) > capacity (see Step 4) | soft at ≤120%, hard above |

`viable = no hard conflicts`. Hard conflicts block Screen 5 but never block browsing.

### Step 2 — Water envelope

`waterTarget` = intersection of all selected species' ranges (computed per-axis: `[max(mins), min(maxes)]`). This envelope is the master filter for every subsequent match.

### Step 3 — Substrate scoring

For each substrate valid in the environment, score 0–100:
`+40` if `burrowFriendly` and any selected species is a burrower (corydoras, loach, crayfish, tadpole — encode as `burrower: boolean` derived from category/diet table in `scoring.ts`); `+25` anchor quality × (will rooted plants likely be recommended? yes if any candidate plant has non-empty `substrateIds`); `+20` if `phEffect` pushes toward the centre of `waterTarget.ph`, `−20` if it pushes outside it; `+15` intention bonus (sustainability → aquatic-soil; aesthetic → sand/aqua-soil-capped; wildlife → clay-loam for ponds). Top score = `recommended` severity and pre-selected; others listed as alternatives. If any selected wildlife *requires* burrowing substrate, the top burrow-friendly substrate is `required`.

### Step 4 — Bioload & capacity

`capacityUnits = volumeLitres / 10` baseline, multiplied by `(1 + 0.15 · Σ accepted plant filtrationScore)` capped at ×1.6, and ×1.25 for ponds (natural buffering). The catalogue's bioload meter and the bioload conflict both use this function — single source of truth in `bioload.ts`.

### Step 5 — Plant scoring

Filter: environment match, `ph`/`tempC` ranges overlap `waterTarget`, not in any selected species' `incompatibleWildlifeIds` (unless the only conflicts are `optional`-tier — then keep with a caution reason). Score each survivor:

```
base 30
+25 · (matches of selected wildlife in compatibleWildlifeIds, capped at 2)
+20 if plant is a foodSource of any selected herbivore/omnivore  (foodSourceIds contains 'plant:<id>')
+15 · oxygenationScore/3   weighted ×2 if intention = sustainability
+15 · filtrationScore/3    weighted ×2 if intention = sustainability
+10 zone-coverage bonus: first plant proposed for an uncovered PlantZone
intention overlays:
  aesthetic:  +15 if seasonalPalette varies across seasons (flowering/colour interest), prefer mixed matureHeightCm
  wildlife:   +15 if marginal/bog zone (pond edge habitat), +10 if any amphibian selected and zone = 'submerged' (spawning)
```

Severity: a plant is `required` if a selected species' survival depends on it (its id appears in `foodSourceIds` of a selected herbivore with no other accepted food plant, or it's the sole spawning medium for a selected breeder). Top ~6 by score → `recommended`; next 4 → `optional`; rest dropped. Counts: floating/carpet default 3 clusters, stalks 2, rosettes 1; scale ×2 above 4000 L.

### Step 6 — Companion scoring

Candidate pool: wildlife in the environment, water-compatible with the envelope, no predation either direction with selections, fits remaining bioload. Score: `+30` if listed in any selected species' `companionIds`; `+25` if it eats waste/algae (`diet ∈ {detritivore}` or `foodSourceIds` includes `'abstract:algae'|'abstract:biofilm'|'abstract:detritus'`) — **weighted ×2 for sustainability intention** (clean-up crews are the backbone of low-maintenance systems); `+15` wildlife intention if it adds a new `category`; `+10` aesthetic if `accentHex` contrast vs. current palette is high (simple hue-distance check). Emit top 4. A detritivore is `recommended` (not optional) whenever intention = sustainability and none is selected.

### Step 7 — Features & maintenance tips

Features: any feature whose `requiredFor` intersects selections → `required` (e.g. shallow-shelf/ramp for newts & frogs, basking log for amphibians, netting if heron threat applies — pond + fish > 15 cm). `benefitsWildlifeIds` matches → `recommended`. Maintenance tips are **templated strings** assembled from facts, not free prose, e.g.:

- "Target pH {lo}–{hi}; test weekly for the first month." (always)
- "Feed sparingly — {detritivore} and {plant} will close most of the nutrient loop." (sustainability + detritivore accepted)
- "Thin {fastPlant} every 2–3 weeks or it will shade lower plants." (any fast floating plant)
- "In late autumn, cut back marginals and stop feeding below 10 °C." (pond)
- "Drape netting before {month}: herons hunt at dawn." (heron threat active)

### Reason strings

Every `RecommendationItem.reasons[]` entry comes from a fixed template table keyed by the scoring rule that fired ("Oxygenates the water for your {fishName}", "Gives {shrimpName} cover from {predatorName}"). Deterministic, testable, and reads as if hand-written. **No LLM calls anywhere in this engine.**

---

## 8. Step-by-Step Build Order

Each step ends in a runnable, demonstrable state. Do them in order; do not parallelise 5–7 with 8–10.

1. **Scaffold.** `npm create vite@latest ecotank -- --template react-ts`; add Tailwind, Zustand, strict tsconfig (`noUncheckedIndexedAccess: true`). Commit the empty shell running.
2. **Types + seed data.** Author `data/types.ts` exactly as §2, then the full seed catalogue (24 wildlife / 18 plants / 6 substrates / 8 features) with `byId` lookups that throw on unknown ids. Add a `data/validate.ts` dev-time script asserting every cross-reference id resolves — run it once at app start in dev.
3. **Store + screen state machine.** Zustand store with `config`, `simulation`, `screen`, and actions (`selectEnvironment`, `toggleWildlife`, `setCount`, `acceptRec`, `setSimDays`, …). Wire `App.tsx` to render placeholder screens with working breadcrumb navigation.
4. **Screens 1–2.** Environment + volume selection, intention selection. Static SVG illustrations are fine here.
5. **Recommendation engine.** `bioload.ts` → `conflicts.ts` → `scoring.ts` → `recommend.ts`, exactly per §7. Verify in a dev console panel: log the `RecommendationSet` for 3 hand-picked configs (betta+shrimp tank; koi pond; frog wildlife pond) and sanity-check severity/scores before building any UI for it.
6. **Screen 3 — Catalogue.** Cards, tabs, selection tray, live bioload meter, live grey-out of hard-conflicting cards (reuse `conflicts.ts` pairwise checks).
7. **Screen 4 — Recommendations.** Water gauge, conflict banner, four rec groups, accept/skip, maintenance accordion. The mini-preview canvas slot ships as an empty placeholder div this step.
8. **Renderer core.** `Renderer` class: rAF loop, DPR-aware resize, virtual 1600×700 transform, layer pipeline scaffold drawing waterBody + substrate + surface ripple for both environments. Mount it in `SimulationScreen` behind a hardcoded snapshot.
9. **Procedural sprites.** All `SpriteSpec` draw routines. Build a hidden dev route (`?gallery=1`) rendering every species/plant sprite in a grid at 3 growth stages — this is the visual QA surface for the whole catalogue.
10. **Wildlife motion + plant sway.** Steering, zones, shoaling, facing hysteresis; sway oscillators. Ambient clock only — world is alive at `simDays = 0`.
11. **Simulation time.** `clock.ts`, `growth.ts`, `ecosystemSnapshot.ts`; timeline slider, play/pause, speeds, range picker, season badge; seasonal palettes + vignette + dormancy/absence behaviours. Wire snapshot memoisation.
12. **Inspector + mini-preview + polish.** Hover hit-testing (coarse bounding circles in virtual units), InspectorPopover, the static mini-preview on Screen 4 (single `renderOnce(snapshot)` call), back-navigation state preservation, empty/edge states (0 selections, over-bioload, non-viable), and a final performance pass against the §5 hard rules.

**Definition of done:** a user can go pond → wildlife habitat → frog + sticklebacks + pond snails → accept clay-loam, elodea, marsh marigold, shallow shelf → scrub a 1-year timeline and watch marginals flower in summer, frogs breed in spring and go dormant in winter, and plants brown down and regrow — at 60 fps, with zero network calls.
