// Single source of truth for every type that crosses the client/server boundary,
// the versioned reference catalogue, and the pure deterministic domain core
// (engine + sim). Imported by both `client` and `server`.
export * from './schemas';
export * from './catalogue';
export { validateData } from './catalogue/validate';
export { catalogueDigest, allCatalogueIds } from './catalogue/digest';
export { CATALOGUE_VERSION } from './catalogue/version';
export * from './engine';
export * from './sim';
