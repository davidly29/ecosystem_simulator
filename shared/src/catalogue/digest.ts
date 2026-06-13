import { WILDLIFE, PLANTS, SUBSTRATES, FEATURES } from './index';
import type { EnvironmentType } from '../schemas';

/**
 * Closed-world catalogue digest (Addendum §A6 / spec §5.3): a compact, exact
 * enumeration of every catalogue entity for an environment, injected wholesale
 * into AI prompts so the model can only reference real ids. Lives in `shared`
 * because both the server prompt builders and the client (offline grounding)
 * need an identical view.
 */
export function catalogueDigest(env: EnvironmentType): string {
  const inEnv = <T extends { environments: EnvironmentType[] }>(xs: T[]) =>
    xs.filter((x) => x.environments.includes(env));

  const wl = inEnv(WILDLIFE)
    .map((w) => `${w.id} (${w.name}, ${w.category}, ${w.diet})`)
    .join('; ');
  const pl = inEnv(PLANTS)
    .map((p) => `${p.id} (${p.name}, ${p.zone})`)
    .join('; ');
  const sub = inEnv(SUBSTRATES)
    .map((s) => `${s.id} (${s.name})`)
    .join('; ');
  const ft = inEnv(FEATURES)
    .map((f) => `${f.id} (${f.name})`)
    .join('; ');

  return [
    `ENVIRONMENT: ${env}`,
    `WILDLIFE IDS: ${wl}`,
    `PLANT IDS: ${pl}`,
    `SUBSTRATE IDS: ${sub}`,
    `FEATURE IDS: ${ft}`,
  ].join('\n');
}

/** All catalogue ids (any environment) — used by the grounding gate id-check. */
export function allCatalogueIds(): {
  wildlife: Set<string>;
  plants: Set<string>;
  substrates: Set<string>;
  features: Set<string>;
} {
  return {
    wildlife: new Set(WILDLIFE.map((w) => w.id)),
    plants: new Set(PLANTS.map((p) => p.id)),
    substrates: new Set(SUBSTRATES.map((s) => s.id)),
    features: new Set(FEATURES.map((f) => f.id)),
  };
}
