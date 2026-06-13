import type { PlantEntity, Season } from '../core';
import { hexToHsl } from '../engine/scoring';
import { mulberry32, hashString, mixSeeds } from './rng';

/**
 * Deterministic logistic plant growth (§6).
 *   growth01(d) = 1 / (1 + e^(−k·(d − d₅₀)))
 * Each instance jitters d₅₀ ±15% so beds fill in organically.
 */
const GROWTH_PARAMS: Record<PlantEntity['growthRate'], { k: number; d50: number }> = {
  fast: { k: 0.1, d50: 25 },
  medium: { k: 0.05, d50: 55 },
  slow: { k: 0.028, d50: 95 },
};

export function growth01(
  simDays: number,
  plant: PlantEntity,
  masterSeed: number,
  instanceIndex: number,
): number {
  const { k, d50 } = GROWTH_PARAMS[plant.growthRate];
  const instanceSeed = mixSeeds(masterSeed, hashString(`${plant.id}:${instanceIndex}`));
  const jitter = (mulberry32(instanceSeed)() - 0.5) * 2 * 0.15; // ±15%
  const jd50 = d50 * (1 + jitter);
  return 1 / (1 + Math.exp(-k * (simDays - jd50)));
}

/**
 * A plant is deciduous if its winter palette is brown-dominant (red channel
 * outweighs green). Deciduous pond plants die back in winter; evergreens
 * (hornwort, moss) persist. (§6)
 */
export function isDeciduous(plant: PlantEntity): boolean {
  const winter = plant.seasonalPalette.winter;
  const r = parseInt(winter.slice(1, 3), 16);
  const g = parseInt(winter.slice(3, 5), 16);
  return r >= g; // brown/amber → deciduous
}

/**
 * Effective growth including winter dieback for pond deciduous plants.
 * Tanks (always summer) never apply dieback.
 */
export function effectiveGrowth(
  base01: number,
  plant: PlantEntity,
  season: Season,
): number {
  if (season === 'winter' && isDeciduous(plant)) {
    return base01 * 0.35;
  }
  return base01;
}

/**
 * Population scaling for fast floating plants (duckweed etc.): rendered cluster
 * count = round(baseCount · (0.5 + growth01 · 1.5)), conveying spread. (§6)
 */
export function floatingClusterCount(baseCount: number, growth: number, cap: number): number {
  if (baseCount <= 0) return 0;
  return Math.min(cap, Math.max(1, Math.round(baseCount * (0.5 + growth * 1.5))));
}

/** Saturation-weighted "is this colour brownish" check used for autumn tints. */
export function isMutedColour(hex: string): boolean {
  return hexToHsl(hex).s < 0.25;
}
