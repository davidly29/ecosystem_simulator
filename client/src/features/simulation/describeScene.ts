import type { EcosystemConfig } from '@ecotank/shared';
import { snapshotMemo, getWildlife, getPlant, seasonLabel } from '@ecotank/shared';

/**
 * Turns the render snapshot into words (spec §3.2). The canvas is purely visual,
 * so screen-reader users get the same information from a live aria-label + a
 * visually-hidden data table, both regenerated from this description.
 */
export interface SceneDescription {
  label: string; // canvas aria-label — a one-line summary of the scene
  live: string; // concise text for the polite live region
  timeLabel: string; // "day 142, summer" / "week 5"
  wildlife: Array<{ name: string; count: number; activity: string }>;
  plants: Array<{ name: string; growthPct: number }>;
}

const ACTIVITY_WORD: Record<string, string> = {
  active: 'active',
  dormant: 'dormant',
  breeding: 'breeding',
  absent: 'away',
};

export function describeScene(config: EcosystemConfig, simDays: number): SceneDescription {
  const snap = snapshotMemo(config, simDays);
  const day = Math.floor(snap.simDays);
  const envWord = config.environment === 'pond' ? 'Pond' : 'Aquarium';
  const timeLabel =
    config.environment === 'tank'
      ? `week ${Math.floor(day / 7) + 1}`
      : `day ${day}, ${seasonLabel(snap.season)}`;

  const wildlife = snap.wildlife.map((w) => ({
    name: getWildlife(w.wildlifeId).name,
    count: w.count,
    activity: ACTIVITY_WORD[w.activity] ?? w.activity,
  }));

  // Average growth per plant species.
  const byPlant = new Map<string, number[]>();
  for (const p of snap.plants) {
    const arr = byPlant.get(p.plantId) ?? [];
    arr.push(p.growth01);
    byPlant.set(p.plantId, arr);
  }
  const plants = [...byPlant.entries()].map(([id, gs]) => ({
    name: getPlant(id).name,
    growthPct: Math.round((gs.reduce((a, b) => a + b, 0) / gs.length) * 100),
  }));

  const creatureText =
    wildlife.length === 0
      ? 'no animals'
      : wildlife.map((w) => `${w.count} ${w.name} ${w.activity}`).join(', ');
  const plantText =
    plants.length === 0 ? '' : `; plants: ${plants.map((p) => `${p.name} ${p.growthPct}%`).join(', ')}`;

  const label = `${envWord}, ${timeLabel}. ${creatureText}${plantText}.`;

  const activeN = wildlife.filter((w) => w.activity === 'active' || w.activity === 'breeding').reduce((n, w) => n + w.count, 0);
  const dormantN = wildlife.filter((w) => w.activity === 'dormant').reduce((n, w) => n + w.count, 0);
  const live = `${timeLabel}: ${activeN} active${dormantN ? `, ${dormantN} dormant` : ''}.`;

  return { label, live, timeLabel, wildlife, plants };
}
