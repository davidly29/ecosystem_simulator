import type {
  EcosystemConfig,
  Intention,
  PlantEntity,
  Range,
  SubstrateType,
  WildlifeEntity,
} from '../core';
import { midpoint } from './ranges';

// ───────────────────────── Colour helpers ─────────────────────────

interface HSL {
  h: number; // 0–360
  s: number; // 0–1
  l: number; // 0–1
}

export function hexToHsl(hex: string): HSL {
  const m = hex.replace('#', '');
  const r = parseInt(m.slice(0, 2), 16) / 255;
  const g = parseInt(m.slice(2, 4), 16) / 255;
  const b = parseInt(m.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  const d = max - min;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / d) % 6;
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, l };
}

/** Circular hue distance, normalised 0–1 (0 = same hue, 1 = opposite). */
export function hueDistance(hexA: string, hexB: string): number {
  const a = hexToHsl(hexA);
  const b = hexToHsl(hexB);
  let d = Math.abs(a.h - b.h);
  if (d > 180) d = 360 - d;
  return d / 180;
}

/** Whether a plant's seasonal palette shows real colour interest (flowering). */
export function paletteVaries(plant: PlantEntity): boolean {
  const hexes = [
    plant.seasonalPalette.spring,
    plant.seasonalPalette.summer,
    plant.seasonalPalette.autumn,
    plant.seasonalPalette.winter,
  ];
  let maxDist = 0;
  for (let i = 0; i < hexes.length; i++) {
    for (let j = i + 1; j < hexes.length; j++) {
      maxDist = Math.max(maxDist, hueDistance(hexes[i]!, hexes[j]!));
    }
  }
  return maxDist > 0.12;
}

// ───────────────────────── Behaviour tables ─────────────────────────

/** Burrowers benefit from soft / diggable substrate (§7 step 3). */
export function isBurrower(w: WildlifeEntity): boolean {
  if (w.category === 'amphibian') return true; // frogs/newts overwinter in silt
  if (w.category === 'fish' && w.diet === 'detritivore' && w.swimZone === 'bottom') return true;
  return false;
}

/** Species for which a soft/burrowable bed is essential, not just nice. */
export function requiresBurrowSubstrate(w: WildlifeEntity): boolean {
  // Corydoras must have soft sand to sift without damaging their barbels.
  return w.id === 'corydoras';
}

/** Cleans up waste/algae — the backbone of low-maintenance systems. */
export function isCleanupCrew(w: WildlifeEntity): boolean {
  if (w.diet === 'detritivore') return true;
  return ['abstract:algae', 'abstract:biofilm', 'abstract:detritus'].some((a) =>
    w.foodSourceIds.includes(a),
  );
}

// ───────────────────────── Intention weighting ─────────────────────────

/** Per-intention emphasis used across scoring (documents §7 weight tables). */
export const INTENTION_WEIGHTS: Record<
  Intention,
  { oxygenFiltration: number; cleanupCrew: number }
> = {
  sustainability: { oxygenFiltration: 2, cleanupCrew: 2 },
  wildlife: { oxygenFiltration: 1, cleanupCrew: 1 },
  aesthetic: { oxygenFiltration: 1, cleanupCrew: 1 },
};

export interface Scored {
  score: number;
  reasons: string[];
}

const clampScore = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));

// ───────────────────────── Substrate scoring (§7 step 3) ─────────────────────────

export function scoreSubstrate(
  sub: SubstrateType,
  config: EcosystemConfig,
  waterTargetPh: Range,
  rootedPlantsLikely: boolean,
  selected: WildlifeEntity[],
): Scored {
  let score = 0;
  const reasons: string[] = [];

  const burrowers = selected.filter(isBurrower);
  if (sub.burrowFriendly && burrowers.length > 0) {
    score += 40;
    reasons.push(`Soft enough for ${burrowers[0]!.name} to sift and burrow.`);
  }

  if (rootedPlantsLikely && sub.plantAnchorQuality > 0) {
    score += 25 * (sub.plantAnchorQuality / 3);
    if (sub.plantAnchorQuality >= 2) reasons.push('Anchors rooted plants firmly.');
  }

  // pH push toward the centre of the target band (relative to neutral 7.0).
  const centre = midpoint(waterTargetPh);
  const desired = Math.sign(centre - 7.0); // <0 wants acidifying, >0 wants alkalising
  if (sub.phEffect !== 0 && desired !== 0) {
    if (sub.phEffect === desired) {
      score += 20;
      reasons.push(`Nudges pH toward your ${centre.toFixed(1)} target.`);
    } else {
      score -= 20;
    }
  }

  // Intention bonus.
  const intentBonus =
    (config.intention === 'sustainability' && sub.id === 'aquatic-soil') ||
    (config.intention === 'aesthetic' && (sub.id === 'sand' || sub.id === 'aqua-soil-capped')) ||
    (config.intention === 'wildlife' && sub.id === 'clay-loam');
  if (intentBonus) {
    score += 15;
    reasons.push(`A natural fit for a ${labelIntention(config.intention)} build.`);
  }

  if (reasons.length === 0) reasons.push('A workable, neutral base.');
  return { score: clampScore(score), reasons };
}

// ───────────────────────── Plant scoring (§7 step 5) ─────────────────────────

export function scorePlant(
  plant: PlantEntity,
  config: EcosystemConfig,
  selected: WildlifeEntity[],
): Scored {
  let score = 30;
  const reasons: string[] = [];
  const w = INTENTION_WEIGHTS[config.intention];

  // Compatible wildlife matches (capped at 2).
  const matches = selected.filter((s) => plant.compatibleWildlifeIds.includes(s.id));
  if (matches.length > 0) {
    const capped = Math.min(matches.length, 2);
    score += 25 * capped;
    reasons.push(`Shelters your ${matches.slice(0, 2).map((m) => m.name).join(' and ')}.`);
  }

  // Food source for a selected herbivore/omnivore.
  const grazers = selected.filter(
    (s) =>
      (s.diet === 'herbivore' || s.diet === 'omnivore') &&
      s.foodSourceIds.includes(`plant:${plant.id}`),
  );
  if (grazers.length > 0) {
    score += 20;
    reasons.push(`A food source for your ${grazers[0]!.name}.`);
  }

  // Oxygenation & filtration (weighted ×2 for sustainability).
  if (plant.oxygenationScore > 0) {
    score += 15 * (plant.oxygenationScore / 3) * w.oxygenFiltration;
    if (plant.oxygenationScore >= 2) reasons.push('Oxygenates the water column.');
  }
  if (plant.filtrationScore > 0) {
    score += 15 * (plant.filtrationScore / 3) * w.oxygenFiltration;
    if (plant.filtrationScore >= 2) reasons.push('Soaks up nutrients and polishes the water.');
  }

  // Intention overlays.
  if (config.intention === 'aesthetic' && paletteVaries(plant)) {
    score += 15;
    reasons.push('Seasonal flowers add colour and drama.');
  }
  if (config.intention === 'wildlife') {
    if (plant.zone === 'marginal' || plant.zone === 'bog') {
      score += 15;
      reasons.push('Builds vital pond-edge habitat.');
    }
    const amphibians = selected.filter((s) => s.category === 'amphibian');
    if (amphibians.length > 0 && plant.zone === 'submerged') {
      score += 10;
      reasons.push(`Spawning cover for your ${amphibians[0]!.name}.`);
    }
  }

  if (reasons.length === 0) reasons.push('A reliable, easy-care plant for this setup.');
  return { score: clampScore(score), reasons };
}

// ───────────────────────── Companion scoring (§7 step 6) ─────────────────────────

export function scoreCompanion(
  cand: WildlifeEntity,
  config: EcosystemConfig,
  selected: WildlifeEntity[],
): Scored {
  let score = 0;
  const reasons: string[] = [];
  const w = INTENTION_WEIGHTS[config.intention];

  // Explicit companion of a selected species.
  const friends = selected.filter((s) => s.companionIds.includes(cand.id));
  if (friends.length > 0) {
    score += 30;
    reasons.push(`A proven tankmate for your ${friends[0]!.name}.`);
  }

  // Clean-up crew (×2 for sustainability).
  if (isCleanupCrew(cand)) {
    score += 25 * w.cleanupCrew;
    reasons.push('Grazes algae and waste, closing the nutrient loop.');
  }

  // Wildlife intention: adds a new category.
  if (config.intention === 'wildlife') {
    const categories = new Set(selected.map((s) => s.category));
    if (!categories.has(cand.category)) {
      score += 15;
      reasons.push(`Adds ${cand.category} life to your habitat.`);
    }
  }

  // Aesthetic: high colour contrast against the current palette.
  if (config.intention === 'aesthetic' && selected.length > 0) {
    const avgDist =
      selected.reduce((sum, s) => sum + hueDistance(cand.sprite.accentHex, s.sprite.bodyHex), 0) /
      selected.length;
    if (avgDist > 0.3) {
      score += 10;
      reasons.push('A vivid colour contrast against your current selection.');
    }
  }

  if (reasons.length === 0) reasons.push('A peaceful, compatible addition.');
  return { score: clampScore(score), reasons };
}

function labelIntention(i: Intention): string {
  return i === 'sustainability' ? 'self-sustaining' : i === 'wildlife' ? 'wildlife' : 'showcase';
}
