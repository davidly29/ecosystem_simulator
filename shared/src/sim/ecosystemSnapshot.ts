import type { EcosystemConfig, RenderSnapshot, Season } from '../core';
import { getPlant, getWildlife } from '../core';
import { clock } from './clock';
import { growth01, effectiveGrowth, floatingClusterCount } from './growth';
import { mixSeeds, hashString, mulberry32 } from './rng';
import { lerpColor, smoothstep } from './easing';

/** Base water tint per season; current→next lerped by seasonBlend (§5/§6). */
const WATER_TINT: Record<Season, string> = {
  spring: '#3E7E8E',
  summer: '#2E5F74',
  autumn: '#356070',
  winter: '#2A4E5E',
};

const MAX_PLANT_INSTANCES_PER_TYPE = 12;

type Activity = RenderSnapshot['wildlife'][number]['activity'];

/**
 * (config, simDays) → RenderSnapshot. The single contract between simulation
 * logic and rendering (§3). Pure & deterministic from config.seed.
 */
export function ecosystemSnapshot(config: EcosystemConfig, simDays: number): RenderSnapshot {
  const isTank = config.environment === 'tank';
  const { season, nextSeason, seasonBlend } = isTank
    ? { season: 'summer' as Season, nextSeason: 'summer' as Season, seasonBlend: 0 }
    : clock(simDays);

  const waterTintHex = lerpColor(WATER_TINT[season], WATER_TINT[nextSeason], smoothstep(seasonBlend));

  // ── Plants ──
  const plants: RenderSnapshot['plants'] = [];
  for (const accepted of config.acceptedRecommendations.plantIds) {
    const plant = getPlant(accepted.plantId);
    let count = Math.min(accepted.count, MAX_PLANT_INSTANCES_PER_TYPE);

    // Fast floating plants spread their population with growth.
    if (plant.zone === 'floating' && plant.growthRate === 'fast') {
      const sampleGrowth = growth01(simDays, plant, config.seed, 0);
      count = floatingClusterCount(count, sampleGrowth, MAX_PLANT_INSTANCES_PER_TYPE);
    }

    for (let i = 0; i < count; i++) {
      const instanceSeed = mixSeeds(config.seed, hashString(`${plant.id}:${i}`));
      const rnd = mulberry32(instanceSeed);
      const jitter = (rnd() - 0.5) * (0.9 / Math.max(count, 1));
      const x = (count === 1 ? 0.5 : 0.08 + (0.84 * i) / Math.max(count - 1, 1)) + jitter;
      const base = growth01(simDays, plant, config.seed, i);
      const g = effectiveGrowth(base, plant, season);
      plants.push({
        plantId: plant.id,
        x: Math.max(0.04, Math.min(0.96, x)),
        growth01: g,
        instanceSeed,
      });
    }
  }

  // ── Wildlife (selected + accepted companions, merged by id) ──
  const counts = new Map<string, number>();
  for (const sel of config.selectedWildlife) {
    counts.set(sel.wildlifeId, (counts.get(sel.wildlifeId) ?? 0) + sel.count);
  }
  for (const comp of config.acceptedRecommendations.companionIds) {
    counts.set(comp.wildlifeId, (counts.get(comp.wildlifeId) ?? 0) + comp.count);
  }

  const wildlife: RenderSnapshot['wildlife'] = [];
  for (const [wildlifeId, count] of counts) {
    const w = getWildlife(wildlifeId);
    const activity: Activity = w.seasonalBehaviour?.[season] ?? 'active';
    wildlife.push({ wildlifeId, count, activity });
  }

  return {
    environment: config.environment,
    season,
    seasonBlend,
    waterTintHex,
    plants,
    wildlife,
    substrateId: config.acceptedRecommendations.substrateId,
    featureIds: config.acceptedRecommendations.featureIds,
    simDays,
  };
}

/** Memoised snapshot: ecology re-derived 4×/sim-day, drawing is per-frame (§6). */
let cacheKey = '';
let cached: RenderSnapshot | null = null;

export function snapshotMemo(config: EcosystemConfig, simDays: number): RenderSnapshot {
  const quarterDay = Math.floor(simDays * 4);
  const key = `${config.seed}|${config.environment}|${quarterDay}|${configHash(config)}`;
  if (key === cacheKey && cached) return cached;
  cached = ecosystemSnapshot(config, simDays);
  cacheKey = key;
  return cached;
}

function configHash(config: EcosystemConfig): string {
  const w = config.selectedWildlife.map((s) => `${s.wildlifeId}x${s.count}`).join(',');
  const a = config.acceptedRecommendations;
  const p = a.plantIds.map((x) => `${x.plantId}x${x.count}`).join(',');
  const c = a.companionIds.map((x) => `${x.wildlifeId}x${x.count}`).join(',');
  return `${w}|${p}|${c}|${a.substrateId}|${a.featureIds.join(',')}`;
}
