import type { EcosystemConfig, EcologistTurn } from '@ecotank/shared';
import { getWildlife, getPlant, hasWildlife, hasPlant, detectConflicts, fitness } from '@ecotank/shared';

export interface Delta {
  addWildlife?: Array<{ id: string; count: number }>;
  removeWildlifeIds?: string[];
  addPlantIds?: string[];
}

/**
 * F4 what-if grounding (§5.3): apply a delta to a COPY of the config and run the
 * identical deterministic engine the client uses. The model phrases this result;
 * it never computes the verdict itself.
 */
export function evaluateWhatIf(
  config: EcosystemConfig,
  delta: Delta,
): NonNullable<EcologistTurn['whatIf']> {
  const before = fitness(config).total;
  const next: EcosystemConfig = {
    ...config,
    selectedWildlife: [...config.selectedWildlife],
    acceptedRecommendations: {
      ...config.acceptedRecommendations,
      plantIds: [...config.acceptedRecommendations.plantIds],
      companionIds: [...config.acceptedRecommendations.companionIds],
    },
  };
  const parts: string[] = [];

  for (const add of delta.addWildlife ?? []) {
    if (!hasWildlife(add.id)) continue;
    const count = Math.max(1, Math.min(50, Math.round(add.count)));
    next.selectedWildlife = [
      ...next.selectedWildlife.filter((w) => w.wildlifeId !== add.id),
      { wildlifeId: add.id, count },
    ];
    parts.push(`added ${count}× ${getWildlife(add.id).name}`);
  }
  for (const id of delta.removeWildlifeIds ?? []) {
    if (!hasWildlife(id)) continue;
    next.selectedWildlife = next.selectedWildlife.filter((w) => w.wildlifeId !== id);
    next.acceptedRecommendations.companionIds = next.acceptedRecommendations.companionIds.filter(
      (c) => c.wildlifeId !== id,
    );
    parts.push(`removed ${getWildlife(id).name}`);
  }
  for (const id of delta.addPlantIds ?? []) {
    if (!hasPlant(id)) continue;
    if (!next.acceptedRecommendations.plantIds.some((p) => p.plantId === id)) {
      next.acceptedRecommendations.plantIds = [
        ...next.acceptedRecommendations.plantIds,
        { plantId: id, count: 2 },
      ];
      parts.push(`added ${getPlant(id).name}`);
    }
  }

  return {
    deltaDescription: parts.join(', ') || 'no change',
    resultingConflicts: detectConflicts(next),
    fitnessBefore: before,
    fitnessAfter: fitness(next).total,
  };
}
