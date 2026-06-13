import type { ConflictReport, EcosystemConfig, WildlifeEntity } from '../core';
import { getWildlife, getPlant } from '../core';
import { rangesOverlap } from './ranges';
import { bioloadStatus } from './bioload';

/**
 * Depth implied by a volume preset (§7 step 1 depth check).
 * Anchored table: 50 L → 25 cm … 20000 L → 120 cm; linear interpolation between.
 */
const DEPTH_TABLE: Array<[litres: number, depthCm: number]> = [
  [50, 25],
  [120, 35],
  [250, 45],
  [500, 55],
  [1000, 60],
  [4000, 80],
  [10000, 100],
  [20000, 120],
];

export function depthForVolume(litres: number): number {
  if (litres <= DEPTH_TABLE[0]![0]) return DEPTH_TABLE[0]![1];
  const last = DEPTH_TABLE[DEPTH_TABLE.length - 1]!;
  if (litres >= last[0]) return last[1];
  for (let i = 1; i < DEPTH_TABLE.length; i++) {
    const [hiL, hiD] = DEPTH_TABLE[i]!;
    const [loL, loD] = DEPTH_TABLE[i - 1]!;
    if (litres <= hiL) {
      const f = (litres - loL) / (hiL - loL);
      return loD + f * (hiD - loD);
    }
  }
  return last[1];
}

/** Returns the predator of a predation pair (the one that eats the other). */
function predatorOf(a: WildlifeEntity, b: WildlifeEntity): { predator: WildlifeEntity; prey: WildlifeEntity } {
  const aEatsB = a.foodSourceIds.includes(`wl:${b.id}`);
  const bEatsA = b.foodSourceIds.includes(`wl:${a.id}`);
  if (aEatsB && !bEatsA) return { predator: a, prey: b };
  if (bEatsA && !aEatsB) return { predator: b, prey: a };
  // Fall back to size: the larger animal is the predator.
  return a.adultSizeCm >= b.adultSizeCm ? { predator: a, prey: b } : { predator: b, prey: a };
}

function hasPredation(a: WildlifeEntity, b: WildlifeEntity): boolean {
  return a.threatIds.includes(b.id) || b.threatIds.includes(a.id);
}

/** Does the accepted set include a dense carpet/moss plant (predation cover)? */
function hasCoverPlant(config: EcosystemConfig): boolean {
  return config.acceptedRecommendations.plantIds.some((p) => getPlant(p.plantId).zone === 'carpet');
}

/**
 * Detect every conflict in a config (§7 step 1). Evaluated in order, collected
 * (never short-circuited). `viable` (computed by the caller) = no hard conflicts.
 */
export function detectConflicts(config: EcosystemConfig): ConflictReport[] {
  const reports: ConflictReport[] = [];
  const selected = config.selectedWildlife
    .map((s) => ({ entity: getWildlife(s.wildlifeId), count: s.count }))
    .filter(Boolean);

  const entities = selected.map((s) => s.entity);

  // ── environment ──
  for (const w of entities) {
    if (!w.environments.includes(config.environment)) {
      reports.push({
        kind: 'environment',
        wildlifeIds: [w.id],
        message: `${w.name} cannot live in a ${config.environment}.`,
        resolution: `Remove ${w.name}, or switch your environment.`,
      });
    }
  }

  // ── predation (pairwise, both directions) ──
  for (let i = 0; i < entities.length; i++) {
    for (let j = i + 1; j < entities.length; j++) {
      const a = entities[i]!;
      const b = entities[j]!;
      if (hasPredation(a, b)) {
        const { predator, prey } = predatorOf(a, b);
        const mitigation = hasCoverPlant(config)
          ? ' Dense carpet planting offers the prey some cover (partial mitigation), but the risk remains.'
          : '';
        reports.push({
          kind: 'predation',
          wildlifeIds: [predator.id, prey.id],
          message: `${predator.name} will eat ${prey.name}.`,
          resolution: `Remove one of the two, or add dense carpet plants for ${prey.name} cover (partial mitigation).${mitigation}`,
        });
      }
    }
  }

  // ── water-incompatible (pairwise range intersections) ──
  for (let i = 0; i < entities.length; i++) {
    for (let j = i + 1; j < entities.length; j++) {
      const a = entities[i]!;
      const b = entities[j]!;
      const axes: Array<['pH' | 'temperature' | 'hardness', boolean]> = [
        ['pH', rangesOverlap(a.water.ph, b.water.ph)],
        ['temperature', rangesOverlap(a.water.tempC, b.water.tempC)],
        ['hardness', rangesOverlap(a.water.hardnessDGH, b.water.hardnessDGH)],
      ];
      const clash = axes.filter(([, ok]) => !ok).map(([axis]) => axis);
      if (clash.length > 0) {
        reports.push({
          kind: 'water-incompatible',
          wildlifeIds: [a.id, b.id],
          message: `${a.name} and ${b.name} need incompatible ${clash.join(' & ')}.`,
          resolution: `Their ${clash.join('/')} bands don't overlap — remove one to keep the water within reach of both.`,
        });
      }
    }
  }

  // ── depth ──
  const availableDepth = depthForVolume(config.volumeLitres);
  for (const w of entities) {
    if (config.volumeLitres > 0 && w.water.minDepthCm > availableDepth) {
      reports.push({
        kind: 'depth',
        wildlifeIds: [w.id],
        message: `${w.name} needs at least ${w.water.minDepthCm} cm of depth; this volume gives about ${Math.round(availableDepth)} cm.`,
        resolution: `Choose a larger volume, or remove ${w.name}.`,
      });
    }
  }

  // ── group-size (soft) ──
  for (const sel of selected) {
    if (sel.count < sel.entity.minGroupSize) {
      reports.push({
        kind: 'group-size',
        wildlifeIds: [sel.entity.id],
        message: `${sel.entity.name} is a social species needing at least ${sel.entity.minGroupSize}; you have ${sel.count}.`,
        resolution: `Raise the count to ${sel.entity.minGroupSize} or more for natural behaviour.`,
      });
    }
  }

  // ── bioload (soft ≤120%, hard above) ──
  if (config.volumeLitres > 0 && config.selectedWildlife.length > 0) {
    const status = bioloadStatus(config);
    if (status.ratio > 1.0) {
      reports.push({
        kind: 'bioload',
        wildlifeIds: entities.map((w) => w.id),
        message: `Your stock produces about ${status.load.toFixed(1)} waste units against a capacity of ${status.capacity.toFixed(1)} (${Math.round(status.ratio * 100)}%).`,
        resolution:
          status.ratio > 1.2
            ? 'Reduce stock or increase volume — this is well over a safe load.'
            : 'Add more filtration plants or reduce stock slightly to stay within a healthy margin.',
      });
    }
  }

  return reports;
}

/** A conflict is "hard" (blocks viability) unless it is a soft kind. */
export function isHardConflict(report: ConflictReport, config: EcosystemConfig): boolean {
  if (report.kind === 'group-size') return false;
  if (report.kind === 'bioload') {
    // Hard only above 120%.
    const status = bioloadStatus(config);
    return status.ratio > 1.2;
  }
  return true;
}

export function isViable(reports: ConflictReport[], config: EcosystemConfig): boolean {
  return !reports.some((r) => isHardConflict(r, config));
}

/**
 * Lightweight pairwise hard-conflict check for the catalogue's live grey-out
 * (§4 screen 3): would adding `candidate` to the current selection create a
 * hard predation or zero water-overlap conflict?
 */
export function wouldHardConflict(
  candidate: WildlifeEntity,
  selected: WildlifeEntity[],
): { conflict: boolean; reason: string } {
  for (const other of selected) {
    if (other.id === candidate.id) continue;
    if (hasPredation(candidate, other)) {
      const { predator, prey } = predatorOf(candidate, other);
      return { conflict: true, reason: `${predator.name} will eat ${prey.name}.` };
    }
    const phOk = rangesOverlap(candidate.water.ph, other.water.ph);
    const tempOk = rangesOverlap(candidate.water.tempC, other.water.tempC);
    const hardOk = rangesOverlap(candidate.water.hardnessDGH, other.water.hardnessDGH);
    if (!phOk || !tempOk || !hardOk) {
      const axes = [
        !phOk ? 'pH' : null,
        !tempOk ? 'temperature' : null,
        !hardOk ? 'hardness' : null,
      ].filter(Boolean);
      return { conflict: true, reason: `Incompatible ${axes.join(' & ')} with ${other.name}.` };
    }
  }
  return { conflict: false, reason: '' };
}
