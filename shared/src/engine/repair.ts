import type { EcosystemConfig, RepairPlan, WildlifeEntity } from '../core';
import { WILDLIFE, getWildlife } from '../core';
import { detectConflicts, isHardConflict } from './conflicts';
import { fitness } from './fitness';
import { rangesOverlap } from './ranges';

/**
 * Minimal-edit conflict resolution (§A5.3, F5). For a non-viable config,
 * enumerate single edits (remove / substitute / raise-count), keep those that
 * restore viability, score with fitness(), return the top 3 plans.
 */
export function repair(config: EcosystemConfig): RepairPlan[] {
  const before = fitness(config).total;
  const viableNow = !detectConflicts(config).some((c) => isHardConflict(c, config));
  if (viableNow) return [];

  const plans: RepairPlan[] = [];
  const selected = config.selectedWildlife.map((s) => getWildlife(s.wildlifeId));

  // 1) Remove one species.
  for (const w of selected) {
    const cfg = removeWildlife(config, w.id);
    if (isViable(cfg)) {
      plans.push(makePlan('remove', `Remove ${w.name}`, cfg, before));
    }
  }

  // 2) Substitute one species with the best same-category alternative.
  for (const w of selected) {
    const others = selected.filter((s) => s.id !== w.id);
    const alt = bestAlternative(w, others, config);
    if (alt) {
      const cfg = addWildlife(removeWildlife(config, w.id), alt.id);
      if (isViable(cfg)) {
        plans.push(makePlan('substitute', `Swap ${w.name} → ${alt.name}`, cfg, before));
      }
    }
  }

  // 3) Raise a count to its minimum group size (group-size conflicts).
  for (const sel of config.selectedWildlife) {
    const w = getWildlife(sel.wildlifeId);
    if (sel.count < w.minGroupSize) {
      const cfg = setCount(config, sel.wildlifeId, w.minGroupSize);
      if (isViable(cfg)) {
        plans.push(makePlan('raise-count', `Raise ${w.name} to ${w.minGroupSize}`, cfg, before));
      }
    }
  }

  return dedupe(plans)
    .sort((a, b) => b.fitnessAfter - a.fitnessAfter)
    .slice(0, 3);
}

function isViable(config: EcosystemConfig): boolean {
  return !detectConflicts(config).some((c) => isHardConflict(c, config));
}

function bestAlternative(
  target: WildlifeEntity,
  others: WildlifeEntity[],
  config: EcosystemConfig,
): WildlifeEntity | null {
  const candidates = WILDLIFE.filter(
    (c) =>
      c.id !== target.id &&
      c.id !== 'grey-heron' &&
      c.category === target.category &&
      c.environments.includes(config.environment) &&
      !config.selectedWildlife.some((s) => s.wildlifeId === c.id) &&
      others.every(
        (o) =>
          rangesOverlap(c.water.ph, o.water.ph) &&
          rangesOverlap(c.water.tempC, o.water.tempC) &&
          rangesOverlap(c.water.hardnessDGH, o.water.hardnessDGH) &&
          !c.threatIds.includes(o.id) &&
          !o.threatIds.includes(c.id),
      ),
  );
  let best: WildlifeEntity | null = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const cfg = addWildlife(removeWildlife(config, target.id), c.id);
    const score = fitness(cfg).total;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

// ── Mutations ──

function removeWildlife(config: EcosystemConfig, id: string): EcosystemConfig {
  return { ...config, selectedWildlife: config.selectedWildlife.filter((w) => w.wildlifeId !== id) };
}
function addWildlife(config: EcosystemConfig, id: string): EcosystemConfig {
  return {
    ...config,
    selectedWildlife: [...config.selectedWildlife, { wildlifeId: id, count: getWildlife(id).minGroupSize }],
  };
}
function setCount(config: EcosystemConfig, id: string, count: number): EcosystemConfig {
  return {
    ...config,
    selectedWildlife: config.selectedWildlife.map((w) => (w.wildlifeId === id ? { ...w, count } : w)),
  };
}

function makePlan(
  kind: RepairPlan['kind'],
  description: string,
  config: EcosystemConfig,
  fitnessBefore: number,
): RepairPlan {
  return {
    id: `${kind}-${description.replace(/\s+/g, '-').toLowerCase()}`,
    kind,
    description,
    config,
    fitnessBefore,
    fitnessAfter: fitness(config).total,
  };
}

function dedupe(plans: RepairPlan[]): RepairPlan[] {
  const seen = new Set<string>();
  return plans.filter((p) => {
    const key = p.config.selectedWildlife.map((w) => w.wildlifeId).sort().join(',');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
