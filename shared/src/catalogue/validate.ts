import { WILDLIFE, PLANTS, SUBSTRATES, FEATURES } from './index';
import { hasWildlife, hasPlant, hasSubstrate } from './index';
import {
  WildlifeEntitySchema,
  PlantEntitySchema,
  SubstrateTypeSchema,
  HabitatFeatureSchema,
} from '../schemas';

/**
 * Dev-time integrity check (§8 step 2): assert every cross-reference id
 * resolves. Throws (and logs) on the first batch of problems so the catalogue
 * can never silently drift. Run once at app start in dev.
 */
export function validateData(): void {
  const errors: string[] = [];

  // ── Schema conformance (catches drift against the Zod source of truth) ──
  const schemaCheck = (
    items: unknown[],
    schema: { safeParse: (x: unknown) => { success: boolean; error?: unknown } },
    kind: string,
  ) => {
    items.forEach((item, i) => {
      const r = schema.safeParse(item);
      if (!r.success) {
        errors.push(`${kind}[${i}] failed schema: ${JSON.stringify(r.error)}`.slice(0, 240));
      }
    });
  };
  schemaCheck(WILDLIFE, WildlifeEntitySchema, 'wildlife');
  schemaCheck(PLANTS, PlantEntitySchema, 'plant');
  schemaCheck(SUBSTRATES, SubstrateTypeSchema, 'substrate');
  schemaCheck(FEATURES, HabitatFeatureSchema, 'feature');

  const checkWildlife = (id: string, where: string) => {
    if (!hasWildlife(id)) errors.push(`${where}: unknown wildlife id "${id}"`);
  };
  const checkFoodSource = (ref: string, where: string) => {
    const [prefix, ...rest] = ref.split(':');
    const id = rest.join(':');
    if (prefix === 'plant') {
      if (!hasPlant(id)) errors.push(`${where}: unknown plant id "${id}" in foodSource "${ref}"`);
    } else if (prefix === 'wl') {
      if (!hasWildlife(id)) errors.push(`${where}: unknown wildlife id "${id}" in foodSource "${ref}"`);
    } else if (prefix === 'abstract') {
      // abstract food sources (algae/biofilm/detritus/insects) need no lookup
    } else {
      errors.push(`${where}: malformed foodSource ref "${ref}" (expected plant:/wl:/abstract:)`);
    }
  };

  // ── Wildlife cross-refs ──
  for (const w of WILDLIFE) {
    const where = `wildlife "${w.id}"`;
    w.foodSourceIds.forEach((r) => checkFoodSource(r, where));
    w.companionIds.forEach((id) => checkWildlife(id, `${where}.companionIds`));
    w.threatIds.forEach((id) => checkWildlife(id, `${where}.threatIds`));
    if (w.minGroupSize < 1) errors.push(`${where}: minGroupSize must be >= 1`);
  }

  // ── Plant cross-refs ──
  for (const p of PLANTS) {
    const where = `plant "${p.id}"`;
    p.substrateIds.forEach((id) => {
      if (!hasSubstrate(id)) errors.push(`${where}.substrateIds: unknown substrate id "${id}"`);
    });
    p.compatibleWildlifeIds.forEach((id) => checkWildlife(id, `${where}.compatibleWildlifeIds`));
    p.incompatibleWildlifeIds.forEach((id) => checkWildlife(id, `${where}.incompatibleWildlifeIds`));
  }

  // ── Substrate sanity ──
  for (const s of SUBSTRATES) {
    if (s.environments.length === 0) errors.push(`substrate "${s.id}": no environments`);
  }

  // ── Feature cross-refs ──
  for (const f of FEATURES) {
    const where = `feature "${f.id}"`;
    f.benefitsWildlifeIds.forEach((id) => checkWildlife(id, `${where}.benefitsWildlifeIds`));
    f.requiredFor.forEach((id) => checkWildlife(id, `${where}.requiredFor`));
  }

  if (errors.length > 0) {
    console.error(`[EcoTank] Data validation failed (${errors.length} problem(s)):`);
    errors.forEach((e) => console.error('  • ' + e));
    throw new Error(`EcoTank data validation failed with ${errors.length} problem(s) — see console.`);
  } else {
    const counts = `${WILDLIFE.length} wildlife · ${PLANTS.length} plants · ${SUBSTRATES.length} substrates · ${FEATURES.length} features`;
    console.info(`[EcoTank] Data validation OK — ${counts}.`);
  }
}
