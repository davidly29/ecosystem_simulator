import type {
  DesignBrief,
  EcosystemCandidate,
  EcosystemConfig,
  WildlifeEntity,
} from '../core';
import { WILDLIFE, getWildlife } from '../core';
import { buildRecommendations } from './recommend';
import { fitness } from './fitness';
import { bioloadStatus } from './bioload';
import { getPlant } from '../core';

/**
 * Deterministic beam search over the catalogue (§A5.2). Fully seeded from
 * config.seed → reproducible candidates. Pure; imports only data/ + engine.
 */
const BEAM_WIDTH = 12;
const DEPTH_LIMIT = 10;
const ANCHOR_COUNT = 8;
const MARGINAL_STOP = 1.5;

interface State {
  config: EcosystemConfig;
  score: number;
  sig: string;
}

export function generateCandidates(
  brief: DesignBrief,
  baseConfig: EcosystemConfig,
  n = 3,
  optSeed = 0,
): EcosystemCandidate[] {
  const excluded = new Set(brief.mustExcludeWildlifeIds ?? []);
  const included = brief.mustIncludeWildlifeIds ?? [];

  // ── Base config honouring the brief ──
  const seedConfig: EcosystemConfig = {
    ...baseConfig,
    environment: brief.environment ?? baseConfig.environment,
    intention: brief.intention ?? baseConfig.intention,
    volumeLitres: brief.volumeLitres ?? baseConfig.volumeLitres,
    selectedWildlife: included
      .filter((id) => !excluded.has(id))
      .map((id) => ({ wildlifeId: id, count: getWildlife(id).minGroupSize })),
    acceptedRecommendations: {
      substrateId: null,
      plantIds: (brief.mustIncludePlantIds ?? []).map((id) => ({ plantId: id, count: defaultPlantCount(id) })),
      companionIds: [],
      featureIds: [],
    },
  };

  // ── Anchor seed pool ──
  const anchors = WILDLIFE.filter(
    (w) =>
      w.id !== 'grey-heron' &&
      w.environments.includes(seedConfig.environment) &&
      !excluded.has(w.id) &&
      !included.includes(w.id),
  )
    .map((w) => ({ w, weight: anchorAffinity(w, brief) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, ANCHOR_COUNT);

  let beam: State[] = [];
  for (const { w } of anchors) {
    const cfg = addWildlife(seedConfig, w.id);
    if (!isValid(cfg)) continue;
    beam.push(toState(cfg, brief, optSeed));
  }
  // Also allow a brief-only start (just the must-includes) if any.
  if (seedConfig.selectedWildlife.length > 0 && isValid(seedConfig)) {
    beam.push(toState(seedConfig, brief, optSeed));
  }
  beam = dedupe(beam).sort((a, b) => b.score - a.score).slice(0, BEAM_WIDTH);
  if (beam.length === 0 && isValid(seedConfig)) beam = [toState(seedConfig, brief, optSeed)];

  // ── Beam expansion ──
  let bestScore = beam[0]?.score ?? 0;
  let lowGainStreak = 0;
  for (let depth = 0; depth < DEPTH_LIMIT; depth++) {
    const next: State[] = [...beam];
    for (const state of beam) {
      for (const cfg of expand(state.config)) {
        if (!isValid(cfg)) continue;
        next.push(toState(cfg, brief, optSeed));
      }
    }
    const merged = dedupe(next).sort((a, b) => b.score - a.score).slice(0, BEAM_WIDTH);
    const newBest = merged[0]?.score ?? bestScore;
    if (newBest - bestScore < MARGINAL_STOP) {
      lowGainStreak++;
      if (lowGainStreak >= 2) {
        beam = merged;
        break;
      }
    } else {
      lowGainStreak = 0;
    }
    bestScore = Math.max(bestScore, newBest);
    beam = merged;
  }

  // ── Diversify final ranking (Jaccard distance, −up to 20) ──
  const chosen: State[] = [];
  const pool = [...beam].sort((a, b) => b.score - a.score);
  while (chosen.length < n && pool.length > 0) {
    let bestIdx = 0;
    let bestAdj = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const sim = chosen.length === 0 ? 0 : Math.max(...chosen.map((c) => jaccard(c.config, pool[i]!.config)));
      const adj = pool[i]!.score - sim * 20;
      if (adj > bestAdj) {
        bestAdj = adj;
        bestIdx = i;
      }
    }
    chosen.push(pool.splice(bestIdx, 1)[0]!);
  }

  return chosen.map((state, i) => toCandidate(state.config, i + 1));
}

// ── State helpers ──

function toState(config: EcosystemConfig, brief: DesignBrief, optSeed: number): State {
  const sig = signature(config);
  return { config, score: scoreState(config, brief, sig, optSeed), sig };
}

function scoreState(config: EcosystemConfig, brief: DesignBrief, sig: string, optSeed: number): number {
  const fit = fitness(config);
  let score = fit.total;
  const f = fit.axes;
  const p = brief.preferences;

  if (p.maintenanceEffort === 'minimal') score += f.effort * 0.15;
  if (p.visualStyle === 'colourful') score += f.aesthetic * 0.1;

  const plants = config.acceptedRecommendations.plantIds.map((x) => getPlant(x.plantId));
  if (p.visualStyle === 'wild') score += plants.filter((pl) => pl.zone === 'marginal' || pl.zone === 'bog').length * 3;
  if (p.visualStyle === 'manicured') score += plants.filter((pl) => pl.growthRate === 'slow').length * 3;
  if (p.visualStyle === 'minimalist') {
    const entityCount = config.selectedWildlife.length + config.acceptedRecommendations.companionIds.length;
    if (entityCount > 6) score -= (entityCount - 6) * 5;
  }
  // Small seeded jitter so "Regenerate" reshuffles near-ties without breaking strong winners.
  if (optSeed !== 0) score += (hashStr(`${sig}:${optSeed}`) % 1000) / 1000 * 3;
  return score;
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isValid(config: EcosystemConfig): boolean {
  const rec = buildRecommendations(config);
  if (!rec.viable) return false;
  return bioloadStatus(config).ratio <= 0.9;
}

function expand(config: EcosystemConfig): EcosystemConfig[] {
  const rec = buildRecommendations(config);
  const out: EcosystemConfig[] = [];

  // Substrate (only if none chosen yet).
  if (config.acceptedRecommendations.substrateId === null) {
    const top = rec.substrate.find((s) => s.severity !== 'optional') ?? rec.substrate[0];
    if (top) out.push(setSubstrate(config, top.targetId));
  }
  // Plants (top few not yet accepted).
  const acceptedPlants = new Set(config.acceptedRecommendations.plantIds.map((p) => p.plantId));
  for (const item of rec.plants.slice(0, 6)) {
    if (!acceptedPlants.has(item.targetId)) out.push(addPlant(config, item.targetId, item.count ?? 1));
  }
  // Companions.
  const acceptedComp = new Set(config.acceptedRecommendations.companionIds.map((c) => c.wildlifeId));
  for (const item of rec.companions.slice(0, 4)) {
    if (!acceptedComp.has(item.targetId)) out.push(addCompanion(config, item.targetId, item.count ?? 1));
  }
  // Features.
  for (const item of rec.features) {
    if (!config.acceptedRecommendations.featureIds.includes(item.targetId)) {
      out.push(addFeature(config, item.targetId));
    }
  }
  return out;
}

// ── Config mutations (immutable) ──

function addWildlife(config: EcosystemConfig, id: string): EcosystemConfig {
  if (config.selectedWildlife.some((w) => w.wildlifeId === id)) return config;
  return {
    ...config,
    selectedWildlife: [...config.selectedWildlife, { wildlifeId: id, count: getWildlife(id).minGroupSize }],
  };
}
function setSubstrate(config: EcosystemConfig, substrateId: string): EcosystemConfig {
  return { ...config, acceptedRecommendations: { ...config.acceptedRecommendations, substrateId } };
}
function addPlant(config: EcosystemConfig, plantId: string, count: number): EcosystemConfig {
  return {
    ...config,
    acceptedRecommendations: {
      ...config.acceptedRecommendations,
      plantIds: [...config.acceptedRecommendations.plantIds, { plantId, count }],
    },
  };
}
function addCompanion(config: EcosystemConfig, wildlifeId: string, count: number): EcosystemConfig {
  return {
    ...config,
    acceptedRecommendations: {
      ...config.acceptedRecommendations,
      companionIds: [...config.acceptedRecommendations.companionIds, { wildlifeId, count }],
    },
  };
}
function addFeature(config: EcosystemConfig, featureId: string): EcosystemConfig {
  return {
    ...config,
    acceptedRecommendations: {
      ...config.acceptedRecommendations,
      featureIds: [...config.acceptedRecommendations.featureIds, featureId],
    },
  };
}

// ── Affinity & scoring ──

function anchorAffinity(w: WildlifeEntity, brief: DesignBrief): number {
  let weight = 10;
  const intention = brief.intention;
  if (intention === 'wildlife' && w.category === 'amphibian') weight += 20;
  if (intention === 'sustainability' && w.bioloadUnits <= 1 && w.minGroupSize >= 6) weight += 15;
  if (intention === 'aesthetic' && w.category === 'fish') weight += 8;

  const focus = brief.preferences.biodiversityFocus;
  if (focus && focus.includes(w.category)) weight *= 3;
  return weight;
}

// ── Diversity ──

function entityIds(config: EcosystemConfig): Set<string> {
  return new Set([
    ...config.selectedWildlife.map((w) => `w:${w.wildlifeId}`),
    ...config.acceptedRecommendations.companionIds.map((c) => `w:${c.wildlifeId}`),
    ...config.acceptedRecommendations.plantIds.map((p) => `p:${p.plantId}`),
  ]);
}
function jaccard(a: EcosystemConfig, b: EcosystemConfig): number {
  const sa = entityIds(a);
  const sb = entityIds(b);
  const inter = [...sa].filter((x) => sb.has(x)).length;
  const union = new Set([...sa, ...sb]).size;
  return union === 0 ? 0 : inter / union;
}

function signature(config: EcosystemConfig): string {
  const w = config.selectedWildlife.map((x) => x.wildlifeId).sort().join(',');
  const c = config.acceptedRecommendations.companionIds.map((x) => x.wildlifeId).sort().join(',');
  const p = config.acceptedRecommendations.plantIds.map((x) => x.plantId).sort().join(',');
  return `${w}|${c}|${p}|${config.acceptedRecommendations.substrateId}|${config.acceptedRecommendations.featureIds.slice().sort().join(',')}`;
}
function dedupe(states: State[]): State[] {
  const seen = new Map<string, State>();
  for (const s of states) {
    const existing = seen.get(s.sig);
    if (!existing || s.score > existing.score) seen.set(s.sig, s);
  }
  return [...seen.values()];
}

function defaultPlantCount(id: string): number {
  const p = getPlant(id);
  return p.sprite.kind === 'plantFloating' || p.sprite.kind === 'plantCarpet' ? 3 : p.sprite.kind === 'plantStalks' ? 2 : 1;
}

// ── Candidate assembly + deterministic copy ──

export function toCandidate(config: EcosystemConfig, index: number): EcosystemCandidate {
  const fit = fitness(config);
  const rec = buildRecommendations(config);
  return {
    id: `candidate-${index}`,
    config,
    fitness: fit,
    recommendations: rec,
    headline: buildHeadline(config, fit),
    tradeoffs: buildTradeoffs(config, fit),
  };
}

function buildHeadline(config: EcosystemConfig, fit: ReturnType<typeof fitness>): string {
  const env = config.environment === 'pond' ? 'pond' : 'tank';
  // Pick the axis that contributes most to THIS intention's weighted score, so
  // the headline reflects the design's personality rather than raw stability.
  const dominant = (Object.entries(fit.axes) as Array<[keyof typeof fit.axes, number]>)
    .filter(([k]) => k !== 'viability')
    .sort((a, b) => b[1] * fit.intentionWeights[b[0]] - a[1] * fit.intentionWeights[a[0]])[0]?.[0];
  const adj: Record<string, string> = {
    waterStability: 'Rock-steady',
    nutrientLoop: 'Self-cleaning',
    biodiversity: 'Teeming',
    aesthetic: 'Showpiece',
    effort: 'Low-effort',
  };
  const lead = adj[dominant ?? 'biodiversity'] ?? 'Balanced';
  return `${lead} ${env} · ${config.selectedWildlife.length + config.acceptedRecommendations.companionIds.length} species`;
}

function buildTradeoffs(config: EcosystemConfig, fit: ReturnType<typeof fitness>): string[] {
  const out: string[] = [];
  const a = fit.axes;
  if (a.nutrientLoop >= 70) out.push('Strong nutrient loop — minimal feeding needed.');
  else if (a.nutrientLoop < 40) out.push('Will need regular feeding and water changes.');
  if (a.biodiversity >= 60) out.push('Rich mix of life across zones and roles.');
  if (a.effort >= 75) out.push('Low maintenance burden.');
  else if (a.effort < 45) out.push('Higher upkeep — pruning and seasonal tasks.');
  if (a.aesthetic >= 60) out.push('Strong seasonal colour and structure.');
  else if (a.aesthetic < 35) out.push('Understated looks — function over form.');
  if (out.length < 2) out.push(`${config.acceptedRecommendations.plantIds.length} planted species support the system.`);
  return out.slice(0, 4);
}
