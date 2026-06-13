import type {
  WildlifeEntity,
  PlantEntity,
  SubstrateType,
  HabitatFeature,
} from '../schemas';
import { WILDLIFE } from './wildlife';
import { PLANTS } from './plants';
import { SUBSTRATES } from './substrates';
import { FEATURES } from './features';

export { WILDLIFE } from './wildlife';
export { PLANTS } from './plants';
export { SUBSTRATES } from './substrates';
export { FEATURES } from './features';
export { CATALOGUE_VERSION } from './version';

function indexBy<T extends { id: string }>(items: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (map.has(item.id)) {
      throw new Error(`Duplicate id in catalogue: "${item.id}"`);
    }
    map.set(item.id, item);
  }
  return map;
}

const WILDLIFE_BY_ID = indexBy(WILDLIFE);
const PLANTS_BY_ID = indexBy(PLANTS);
const SUBSTRATES_BY_ID = indexBy(SUBSTRATES);
const FEATURES_BY_ID = indexBy(FEATURES);

function lookup<T>(map: Map<string, T>, id: string, kind: string): T {
  const found = map.get(id);
  if (found === undefined) {
    throw new Error(`Unknown ${kind} id: "${id}"`);
  }
  return found;
}

export const getWildlife = (id: string): WildlifeEntity =>
  lookup(WILDLIFE_BY_ID, id, 'wildlife');
export const getPlant = (id: string): PlantEntity =>
  lookup(PLANTS_BY_ID, id, 'plant');
export const getSubstrate = (id: string): SubstrateType =>
  lookup(SUBSTRATES_BY_ID, id, 'substrate');
export const getFeature = (id: string): HabitatFeature =>
  lookup(FEATURES_BY_ID, id, 'feature');

export const hasWildlife = (id: string): boolean => WILDLIFE_BY_ID.has(id);
export const hasPlant = (id: string): boolean => PLANTS_BY_ID.has(id);
export const hasSubstrate = (id: string): boolean => SUBSTRATES_BY_ID.has(id);
export const hasFeature = (id: string): boolean => FEATURES_BY_ID.has(id);
