import type {
  EcosystemConfig,
  PlantEntity,
  Range,
  RecommendationItem,
  RecommendationSet,
  Severity,
  WildlifeEntity,
} from '../core';
import { WILDLIFE, PLANTS, SUBSTRATES, FEATURES, getWildlife } from '../core';
import { detectConflicts, isViable } from './conflicts';
import { capacityUnits, totalBioload } from './bioload';
import {
  scoreSubstrate,
  scorePlant,
  scoreCompanion,
  requiresBurrowSubstrate,
  isCleanupCrew,
} from './scoring';
import { rangesOverlap } from './ranges';

const DEFAULT_ENVELOPE = {
  ph: [6.0, 8.0] as Range,
  tempC: [18, 26] as Range,
  hardnessDGH: [5, 15] as Range,
};

const SEVERITY_RANK: Record<Severity, number> = { required: 0, recommended: 1, optional: 2 };

function bySeverityThenScore(a: RecommendationItem, b: RecommendationItem): number {
  const sr = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
  return sr !== 0 ? sr : b.score - a.score;
}

/** Per-axis envelope = [max(mins), min(maxes)] across selected species (§7 step 2). */
function waterEnvelope(selected: WildlifeEntity[]) {
  if (selected.length === 0) return { ...DEFAULT_ENVELOPE };
  const axis = (pick: (w: WildlifeEntity) => Range): Range => {
    let lo = -Infinity;
    let hi = Infinity;
    for (const w of selected) {
      const r = pick(w);
      lo = Math.max(lo, r[0]);
      hi = Math.min(hi, r[1]);
    }
    return [lo, hi];
  };
  return {
    ph: axis((w) => w.water.ph),
    tempC: axis((w) => w.water.tempC),
    hardnessDGH: axis((w) => w.water.hardnessDGH),
  };
}

function plantCount(plant: PlantEntity, volumeLitres: number): number {
  let base: number;
  switch (plant.sprite.kind) {
    case 'plantFloating':
    case 'plantCarpet':
      base = 3;
      break;
    case 'plantStalks':
      base = 2;
      break;
    default:
      base = 1; // rosettes & anything else
  }
  return volumeLitres > 4000 ? base * 2 : base;
}

export function buildRecommendations(config: EcosystemConfig): RecommendationSet {
  const selected = config.selectedWildlife.map((s) => getWildlife(s.wildlifeId));
  const conflicts = detectConflicts(config);
  const viable = isViable(conflicts, config);
  const envelope = waterEnvelope(selected);

  // ── Plant candidate pool (needed before substrate scoring) ──
  const plantCandidates = PLANTS.filter((p) => {
    if (!p.environments.includes(config.environment)) return false;
    if (!rangesOverlap(p.ph, envelope.ph)) return false;
    if (!rangesOverlap(p.tempC, envelope.tempC)) return false;
    // Drop plants a selected species would destroy.
    if (selected.some((s) => p.incompatibleWildlifeIds.includes(s.id))) return false;
    return true;
  });
  const rootedPlantsLikely = plantCandidates.some((p) => p.substrateIds.length > 0);

  // ── Step 3: substrate ──
  const substrate = scoreSubstrates(config, envelope.ph, rootedPlantsLikely, selected);

  // ── Step 5: plants ──
  const plants = scorePlants(config, plantCandidates, selected);

  // ── Step 6: companions ──
  const companions = scoreCompanions(config, selected);

  // ── Step 7: features ──
  const features = scoreFeatures(config, selected);

  // ── Maintenance tips ──
  const maintenanceTips = buildMaintenanceTips(config, envelope.ph, selected, plantCandidates, features);

  return {
    viable,
    conflicts,
    waterTarget: { ph: envelope.ph, tempC: envelope.tempC, hardnessDGH: envelope.hardnessDGH },
    substrate,
    plants,
    companions,
    features,
    maintenanceTips,
  };
}

// ───────────────────────── Substrate ─────────────────────────

function scoreSubstrates(
  config: EcosystemConfig,
  waterTargetPh: Range,
  rootedPlantsLikely: boolean,
  selected: WildlifeEntity[],
): RecommendationItem[] {
  const valid = SUBSTRATES.filter((s) => s.environments.includes(config.environment));
  const scored = valid
    .map((sub) => ({
      sub,
      ...scoreSubstrate(sub, config, waterTargetPh, rootedPlantsLikely, selected),
    }))
    .sort((a, b) => b.score - a.score);

  const needsBurrow = selected.some(requiresBurrowSubstrate);
  let requiredId: string | null = null;
  if (needsBurrow) {
    const topBurrow = scored.find((s) => s.sub.burrowFriendly);
    if (topBurrow) requiredId = topBurrow.sub.id;
  }
  const topId = scored[0]?.sub.id ?? null;

  const items = scored.map(({ sub, score, reasons }): RecommendationItem => {
    let severity: Severity = 'optional';
    if (sub.id === requiredId) severity = 'required';
    else if (sub.id === topId) severity = 'recommended';
    return { targetId: sub.id, severity, score, reasons };
  });
  return items.sort(bySeverityThenScore);
}

// ───────────────────────── Plants ─────────────────────────

function scorePlants(
  config: EcosystemConfig,
  candidates: PlantEntity[],
  selected: WildlifeEntity[],
): RecommendationItem[] {
  const scored = candidates
    .map((p) => ({ plant: p, ...scorePlant(p, config, selected) }))
    .sort((a, b) => b.score - a.score);

  // Zone-coverage bonus: +10 to the first plant proposed for each uncovered zone.
  const coveredZones = new Set<string>();
  for (const s of scored) {
    if (!coveredZones.has(s.plant.zone)) {
      coveredZones.add(s.plant.zone);
      s.score = Math.min(100, s.score + 10);
      s.reasons = [...s.reasons, `First plant for your ${s.plant.zone} zone — broadens coverage.`];
    }
  }
  scored.sort((a, b) => b.score - a.score);

  // Required: sole plant food for a grazer that needs plant food.
  const requiredIds = new Set<string>();
  for (const grazer of selected) {
    if (grazer.diet !== 'herbivore' && grazer.diet !== 'omnivore') continue;
    const foodPlants = scored.filter((s) => grazer.foodSourceIds.includes(`plant:${s.plant.id}`));
    if (foodPlants.length === 1) requiredIds.add(foodPlants[0]!.plant.id);
  }

  const items: RecommendationItem[] = scored.map((s, idx): RecommendationItem => {
    let severity: Severity;
    if (requiredIds.has(s.plant.id)) severity = 'required';
    else if (idx < 6) severity = 'recommended';
    else if (idx < 10) severity = 'optional';
    else severity = 'optional';
    return {
      targetId: s.plant.id,
      count: plantCount(s.plant, config.volumeLitres),
      severity,
      score: s.score,
      reasons: s.reasons,
    };
  });

  // Drop everything past the top 10 (rest dropped, §7 step 5).
  const kept = items.filter((_, idx) => idx < 10 || requiredIds.has(items[idx]!.targetId));
  return kept.sort(bySeverityThenScore);
}

// ───────────────────────── Companions ─────────────────────────

function scoreCompanions(
  config: EcosystemConfig,
  selected: WildlifeEntity[],
): RecommendationItem[] {
  const selectedIds = new Set(selected.map((s) => s.id));
  const acceptedCompanionIds = new Set(
    config.acceptedRecommendations.companionIds.map((c) => c.wildlifeId),
  );
  const currentLoad =
    totalBioload(config.selectedWildlife) +
    totalBioload(config.acceptedRecommendations.companionIds);
  const remaining = capacityUnits(config) - currentLoad;

  const pool = WILDLIFE.filter((cand) => {
    if (cand.category === 'bird') return false; // wild visitors, not stockable
    if (!cand.environments.includes(config.environment)) return false;
    if (selectedIds.has(cand.id)) return false;
    // Water compatible with the envelope (vs. every selection).
    const waterOk = selected.every(
      (s) =>
        rangesOverlap(cand.water.ph, s.water.ph) &&
        rangesOverlap(cand.water.tempC, s.water.tempC) &&
        rangesOverlap(cand.water.hardnessDGH, s.water.hardnessDGH),
    );
    if (!waterOk) return false;
    // No predation either direction.
    const predationFree = selected.every(
      (s) => !cand.threatIds.includes(s.id) && !s.threatIds.includes(cand.id),
    );
    if (!predationFree) return false;
    // Fits remaining bioload (per individual).
    if (cand.bioloadUnits > Math.max(remaining, 0.5)) return false;
    return true;
  });

  const scored = pool
    .map((cand) => ({ cand, ...scoreCompanion(cand, config, selected) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  // Sustainability with no clean-up crew yet → the top detritivore is recommended.
  const hasCleanup =
    selected.some(isCleanupCrew) ||
    config.acceptedRecommendations.companionIds.some((c) => isCleanupCrew(getWildlife(c.wildlifeId)));
  let detritivorePromoted = false;

  const items = scored.map((s, idx): RecommendationItem => {
    let severity: Severity = idx < 2 ? 'recommended' : 'optional';
    if (
      config.intention === 'sustainability' &&
      !hasCleanup &&
      !detritivorePromoted &&
      isCleanupCrew(s.cand)
    ) {
      severity = 'recommended';
      detritivorePromoted = true;
    }
    return {
      targetId: s.cand.id,
      count: s.cand.minGroupSize,
      severity,
      score: s.score,
      reasons: acceptedCompanionIds.has(s.cand.id)
        ? [...s.reasons, 'Already in your accepted set.']
        : s.reasons,
    };
  });
  return items.sort(bySeverityThenScore);
}

// ───────────────────────── Features ─────────────────────────

function scoreFeatures(
  config: EcosystemConfig,
  selected: WildlifeEntity[],
): RecommendationItem[] {
  const selectedIds = new Set(selected.map((s) => s.id));
  const items: RecommendationItem[] = [];

  for (const f of FEATURES) {
    if (!f.environments.includes(config.environment)) continue;
    const required = f.requiredFor.some((id) => selectedIds.has(id));
    const benefits = f.benefitsWildlifeIds.filter((id) => selectedIds.has(id));
    if (!required && benefits.length === 0) continue;

    const beneficiary = required
      ? getWildlife(f.requiredFor.find((id) => selectedIds.has(id))!)
      : getWildlife(benefits[0]!);
    const reasons = required
      ? [`Essential for your ${beneficiary.name} — they cannot thrive without it.`]
      : [`Benefits your ${beneficiary.name}.`];
    items.push({
      targetId: f.id,
      severity: required ? 'required' : 'recommended',
      score: required ? 100 : 60 + benefits.length * 5,
      reasons,
    });
  }

  // Heron defence: pond with a fish over 15 cm → netting required (§7 step 7).
  const heronThreat =
    config.environment === 'pond' &&
    selected.some((s) => s.category === 'fish' && s.adultSizeCm > 15);
  if (heronThreat) {
    const reason = 'Herons will hunt fish this size at dawn — netting is the only reliable defence.';
    const existing = items.find((i) => i.targetId === 'pond-netting');
    if (existing) {
      existing.severity = 'required';
      existing.score = 100;
      existing.reasons = [reason];
    } else {
      items.push({ targetId: 'pond-netting', severity: 'required', score: 100, reasons: [reason] });
    }
  }

  return items.sort(bySeverityThenScore);
}

// ───────────────────────── Maintenance tips ─────────────────────────

function buildMaintenanceTips(
  config: EcosystemConfig,
  waterTargetPh: Range,
  selected: WildlifeEntity[],
  plantCandidates: PlantEntity[],
  features: RecommendationItem[],
): string[] {
  const tips: string[] = [];
  const lo = waterTargetPh[0].toFixed(1);
  const hi = waterTargetPh[1].toFixed(1);

  // Always.
  tips.push(`Target pH ${lo}–${hi}; test weekly for the first month.`);

  // Sustainability + a clean-up crew present.
  const detritivore =
    selected.find(isCleanupCrew) ??
    (config.intention === 'sustainability'
      ? WILDLIFE.find((w) => w.environments.includes(config.environment) && isCleanupCrew(w)) ?? null
      : null);
  const filterPlant = plantCandidates.find((p) => p.filtrationScore >= 2);
  if (config.intention === 'sustainability' && detritivore && filterPlant) {
    tips.push(
      `Feed sparingly — ${detritivore.name} and ${filterPlant.name} will close most of the nutrient loop.`,
    );
  }

  // Any fast floating plant.
  const fastFloating = plantCandidates.find(
    (p) => p.growthRate === 'fast' && p.zone === 'floating',
  );
  if (fastFloating) {
    tips.push(`Thin ${fastFloating.name} every 2–3 weeks or it will shade lower plants.`);
  }

  // Pond seasonal.
  if (config.environment === 'pond') {
    tips.push('In late autumn, cut back marginals and stop feeding below 10 °C.');
  }

  // Heron threat active.
  if (features.some((f) => f.targetId === 'pond-netting')) {
    tips.push('Drape netting before April: herons hunt at dawn through spring.');
  }

  return tips;
}
