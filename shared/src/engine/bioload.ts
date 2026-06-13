import type { EcosystemConfig } from '../core';
import { getWildlife, getPlant } from '../core';

/**
 * Bioload & capacity model (§7 step 4) — the single source of truth shared by
 * the catalogue's bioload meter and the bioload conflict check.
 *
 *   capacityUnits = volumeLitres / 10
 *                 × (1 + 0.15 · Σ accepted plant filtrationScore)   [capped ×1.6]
 *                 × 1.25 if pond (natural buffering)
 */
export function capacityUnits(config: EcosystemConfig): number {
  const base = config.volumeLitres / 10;

  const filtrationSum = config.acceptedRecommendations.plantIds.reduce((sum, p) => {
    return sum + getPlant(p.plantId).filtrationScore;
  }, 0);
  const plantMultiplier = Math.min(1 + 0.15 * filtrationSum, 1.6);

  const envMultiplier = config.environment === 'pond' ? 1.25 : 1;

  return base * plantMultiplier * envMultiplier;
}

/** Total bioload of a wildlife selection (count · bioloadUnits). */
export function totalBioload(
  selected: Array<{ wildlifeId: string; count: number }>,
): number {
  return selected.reduce((sum, sel) => {
    return sum + sel.count * getWildlife(sel.wildlifeId).bioloadUnits;
  }, 0);
}

export type BioloadLevel = 'green' | 'amber' | 'red';

export interface BioloadStatus {
  load: number;
  capacity: number;
  ratio: number; // load / capacity
  level: BioloadLevel;
}

/**
 * Bioload status combining selected wildlife + accepted companions against
 * capacity. ≤100% green, ≤120% amber (soft over), >120% red (hard over).
 */
export function bioloadStatus(config: EcosystemConfig): BioloadStatus {
  const wildlifeLoad = totalBioload(config.selectedWildlife);
  const companionLoad = totalBioload(config.acceptedRecommendations.companionIds);
  const load = wildlifeLoad + companionLoad;
  const capacity = capacityUnits(config);
  const ratio = capacity > 0 ? load / capacity : Infinity;

  let level: BioloadLevel = 'green';
  if (ratio > 1.2) level = 'red';
  else if (ratio > 1.0) level = 'amber';

  return { load, capacity, ratio, level };
}
