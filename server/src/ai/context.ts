import type {
  EcosystemConfig,
  EnvironmentType,
  RecommendationSet,
  RenderSnapshot,
} from '@ecotank/shared';
import { WILDLIFE, PLANTS, getWildlife, getPlant, clock, seasonLabel } from '@ecotank/shared';

/**
 * Compact context-block builders (§5.3, Addendum §A6.2). Never send raw seed
 * files — each builder has a token ceiling. Closed-world grounding starts here.
 */

const catalogueCache = new Map<EnvironmentType, string>();

export function catalogueDigest(env: EnvironmentType): string {
  const cached = catalogueCache.get(env);
  if (cached) return cached;
  const wl = WILDLIFE.filter((w) => w.environments.includes(env)).map((w) => {
    const eats = w.foodSourceIds.slice(0, 3).join(',');
    return `${w.id}|${w.category}|pH${w.water.ph[0]}-${w.water.ph[1]}|t${w.water.tempC[0]}-${w.water.tempC[1]}|grp${w.minGroupSize}|bio${w.bioloadUnits}|${w.diet}|eats:${eats}`;
  });
  const pl = PLANTS.filter((p) => p.environments.includes(env)).map(
    (p) =>
      `${p.id}|${p.zone}|light:${p.light}|O2:${p.oxygenationScore}|filt:${p.filtrationScore}|${p.growthRate}`,
  );
  const digest = [
    `# WILDLIFE (${env}) — id|category|pH|temp|minGroup|bioload|diet|eats`,
    ...wl,
    `# PLANTS (${env}) — id|zone|light|oxygenation|filtration|growth`,
    ...pl,
  ].join('\n');
  catalogueCache.set(env, digest);
  return digest;
}

export function engineFactsDigest(rec: RecommendationSet): string {
  const lines: string[] = [];
  lines.push(`viable: ${rec.viable}`);
  lines.push(
    `waterTarget: pH ${fmt(rec.waterTarget.ph)}, temp ${fmt(rec.waterTarget.tempC)}°C, hardness ${fmt(
      rec.waterTarget.hardnessDGH,
    )} dGH`,
  );
  if (rec.conflicts.length) {
    lines.push('conflicts:');
    rec.conflicts.forEach((c) => lines.push(`  - [${c.kind}] ${c.message}`));
  }
  const grp = (name: string, items: RecommendationSet['plants']) => {
    if (!items.length) return;
    lines.push(`${name}:`);
    items
      .slice(0, 6)
      .forEach((i) => lines.push(`  - ${i.targetId} [${i.severity}] :: ${i.reasons.slice(0, 2).join('; ')}`));
  };
  grp('substrate', rec.substrate);
  grp('plants', rec.plants);
  grp('companions', rec.companions);
  grp('features', rec.features);
  if (rec.maintenanceTips.length) {
    lines.push('maintenanceTips:');
    rec.maintenanceTips.forEach((t) => lines.push(`  - ${t}`));
  }
  return lines.join('\n');
}

export function snapshotDigest(snapshot: RenderSnapshot, config: EcosystemConfig): string {
  const day = Math.floor(snapshot.simDays);
  const seasonStr =
    config.environment === 'tank'
      ? `week ${Math.floor(day / 7) + 1}`
      : `day ${day}, ${seasonLabel(clock(snapshot.simDays).season)}`;
  const animals = snapshot.wildlife
    .map((w) => `${getWildlife(w.wildlifeId).name}:${w.activity}(×${w.count})`)
    .join(', ');
  const plantGrowth = summarisePlantGrowth(snapshot);
  return `time: ${seasonStr}\nwildlife: ${animals || 'none'}\nplants: ${plantGrowth || 'none'}`;
}

function summarisePlantGrowth(snapshot: RenderSnapshot): string {
  const byPlant = new Map<string, number[]>();
  for (const p of snapshot.plants) {
    const arr = byPlant.get(p.plantId) ?? [];
    arr.push(p.growth01);
    byPlant.set(p.plantId, arr);
  }
  return [...byPlant.entries()]
    .map(
      ([id, gs]) =>
        `${getPlant(id).name}:${Math.round((gs.reduce((a, b) => a + b, 0) / gs.length) * 100)}%`,
    )
    .join(', ');
}

function fmt(r: readonly [number, number]): string {
  return `${round(r[0])}–${round(r[1])}`;
}
function round(v: number): number {
  return Math.round(v * 10) / 10;
}
