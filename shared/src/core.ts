// Internal barrel for the pure domain core (engine + sim) to import from.
// Deliberately re-exports ONLY schemas + catalogue (types, data, lookups) — never
// engine/sim — so the public `index.ts` (which adds engine + sim) has no import cycle.
export * from './schemas';
export * from './catalogue';
export { catalogueDigest, allCatalogueIds } from './catalogue/digest';
export { CATALOGUE_VERSION } from './catalogue/version';
