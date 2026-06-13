import type {
  EcosystemConfig,
  FitnessAxes,
  FitnessReport,
  Intention,
  Range,
  WildlifeEntity,
} from '../core';
import { getWildlife, getPlant, getSubstrate } from '../core';
import { detectConflicts, isHardConflict } from './conflicts';
import { totalBioload } from './bioload';
import { midpoint, rangeWidth, selectedEnvelope, selectedUnion } from './ranges';
import { hueDistance, isCleanupCrew } from './scoring';

/**
 * Fitness function (§A5.1). Scores a config 0–100 per axis from engine facts,
 * then composites with the intention weight row. Pure; imports only data/ +
 * engine siblings. This is the heart of Tier 1 "intelligence".
 */

// Intention weight rows (§A5.1). viability is a GATE, not a weighted term.
export const INTENTION_FITNESS_WEIGHTS: Record<Intention, Record<keyof FitnessAxes, number>> = {
  sustainability: { viability: 0, waterStability: 0.2, nutrientLoop: 0.35, biodiversity: 0.1, aesthetic: 0.05, effort: 0.3 },
  wildlife: { viability: 0, waterStability: 0.15, nutrientLoop: 0.15, biodiversity: 0.45, aesthetic: 0.1, effort: 0.15 },
  aesthetic: { viability: 0, waterStability: 0.15, nutrientLoop: 0.1, biodiversity: 0.1, aesthetic: 0.5, effort: 0.15 },
};

const clamp = (n: number, lo = 0, hi = 100): number => Math.max(lo, Math.min(hi, n));

export function fitness(config: EcosystemConfig): FitnessReport {
  const selected = config.selectedWildlife.map((s) => getWildlife(s.wildlifeId));
  const companions = config.acceptedRecommendations.companionIds.map((c) => getWildlife(c.wildlifeId));
  const livestock = [...selected, ...companions];
  const plants = config.acceptedRecommendations.plantIds.map((p) => getPlant(p.plantId));

  const conflicts = detectConflicts(config);
  const hard = conflicts.some((c) => isHardConflict(c, config));
  const softCount = conflicts.filter((c) => !isHardConflict(c, config)).length;

  const axes: FitnessAxes = {
    viability: hard ? 0 : clamp(100 - 15 * softCount),
    waterStability: waterStability(selected, config),
    nutrientLoop: nutrientLoop(livestock, plants, config),
    biodiversity: biodiversity(livestock, plants),
    aesthetic: aesthetic(livestock, plants),
    effort: effort(livestock, plants, config),
  };

  const weights = INTENTION_FITNESS_WEIGHTS[config.intention];
  let total = 0;
  if (!hard) {
    total =
      weights.waterStability * axes.waterStability +
      weights.nutrientLoop * axes.nutrientLoop +
      weights.biodiversity * axes.biodiversity +
      weights.aesthetic * axes.aesthetic +
      weights.effort * axes.effort -
      15 * softCount;
  }

  return { total: clamp(Math.round(total)), axes, intentionWeights: weights };
}

// ── Axes ──

function waterStability(selected: WildlifeEntity[], config: EcosystemConfig): number {
  if (selected.length === 0) return 60;
  const axes: Array<(w: WildlifeEntity) => Range> = [
    (w) => w.water.ph,
    (w) => w.water.tempC,
    (w) => w.water.hardnessDGH,
  ];
  let ratioSum = 0;
  for (const pick of axes) {
    const inter = selectedEnvelope(selected, pick);
    const union = selectedUnion(selected, pick);
    const iw = rangeWidth(inter);
    const uw = rangeWidth(union);
    ratioSum += uw > 0 ? iw / uw : 1;
  }
  let score = (ratioSum / axes.length) * 100;

  // Substrate pH alignment bonus.
  if (config.acceptedRecommendations.substrateId) {
    const sub = getSubstrate(config.acceptedRecommendations.substrateId);
    const phEnv = selectedEnvelope(selected, (w) => w.water.ph);
    const centre = midpoint(phEnv);
    const desired = Math.sign(centre - 7);
    if (sub.phEffect !== 0 && desired !== 0) {
      score += sub.phEffect === desired ? 6 : -6;
    }
  }
  return clamp(score);
}

function nutrientLoop(
  livestock: WildlifeEntity[],
  plants: ReturnType<typeof getPlant>[],
  config: EcosystemConfig,
): number {
  const filtrationCapacity = plants.reduce((s, p) => s + p.filtrationScore, 0);
  const bioload =
    totalBioload(config.selectedWildlife) +
    totalBioload(config.acceptedRecommendations.companionIds);
  const detritivoreCoverage = livestock.some(isCleanupCrew) ? 1 : 0;
  if (bioload <= 0) return plants.length > 0 ? 70 : 40;
  return clamp(60 * (filtrationCapacity / bioload) + 40 * detritivoreCoverage);
}

function biodiversity(
  livestock: WildlifeEntity[],
  plants: ReturnType<typeof getPlant>[],
): number {
  const categories = new Set(livestock.map((w) => w.category));
  const zones = new Set(plants.map((p) => p.zone));
  let score = 20 * categories.size + 10 * zones.size;

  const grazer = livestock.some(
    (w) => w.diet === 'herbivore' || w.diet === 'omnivore' || w.diet === 'detritivore',
  );
  const allIds = new Set(livestock.map((w) => w.id));
  const predatorFreeShoal = livestock.some(
    (w) => w.minGroupSize >= 6 && !livestock.some((o) => o.threatIds.includes(w.id) && allIds.has(o.id)),
  );
  if (grazer && predatorFreeShoal) score += 15;
  return clamp(score);
}

function aesthetic(
  livestock: WildlifeEntity[],
  plants: ReturnType<typeof getPlant>[],
): number {
  // Seasonal palette variance (mean spring↔autumn hue distance across plants).
  let paletteVar = 0;
  if (plants.length > 0) {
    paletteVar =
      plants.reduce((s, p) => s + hueDistance(p.seasonalPalette.spring, p.seasonalPalette.autumn), 0) /
      plants.length;
  }

  // Height layering: ≥3 distinct height bands.
  const band = (h: number): number => (h < 15 ? 0 : h <= 40 ? 1 : 2);
  const bands = new Set(plants.map((p) => band(p.matureHeightCm)));
  const layering = bands.size >= 3;

  // Wildlife accent-hue spread.
  let hueSpread = 0;
  if (livestock.length > 1) {
    let maxD = 0;
    for (let i = 0; i < livestock.length; i++) {
      for (let j = i + 1; j < livestock.length; j++) {
        maxD = Math.max(maxD, hueDistance(livestock[i]!.sprite.accentHex, livestock[j]!.sprite.accentHex));
      }
    }
    hueSpread = maxD;
  }

  return clamp(10 + paletteVar * 90 + (layering ? 25 : 0) + hueSpread * 35);
}

function effort(
  livestock: WildlifeEntity[],
  plants: ReturnType<typeof getPlant>[],
  config: EcosystemConfig,
): number {
  let score = 100;
  // Daily-feeding species (predators) not closed by the loop.
  const feeders = livestock.filter(
    (w) => w.diet === 'carnivore' || w.diet === 'insectivore' || (w.diet === 'omnivore' && !isCleanupCrew(w)),
  );
  score -= 10 * feeders.length;
  // Fast plants need pruning.
  score -= 8 * plants.filter((p) => p.growthRate === 'fast').length;
  // Netting / winter tasks.
  const heron = config.environment === 'pond' && livestock.some((w) => w.category === 'fish' && w.adultSizeCm > 15);
  if (heron) score -= 10;
  if (config.environment === 'pond') score -= 5;
  return clamp(score);
}
