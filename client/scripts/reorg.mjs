/**
 * One-shot codemod: migrate client/src/components/* into the v2.0 feature-based
 * structure (spec §2.2). Rewrites every internal relative import to the `@/`
 * absolute alias (so importer depth is irrelevant), then moves files.
 * Run once: node scripts/reorg.mjs
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SRC = fileURLToPath(new URL('../src', import.meta.url));

// src-relative path (no ext) → new src-relative path (no ext)
const MOVE = {
  'components/common/Button': 'ui/Button',
  'components/common/Pill': 'ui/Pill',
  'components/common/Tooltip': 'ui/Tooltip',
  'components/common/Stepper': 'ui/Stepper',
  'components/common/SpriteThumb': 'ui/SpriteThumb',
  'components/common/Breadcrumb': 'app/Breadcrumb',
  'components/ai/AIBadge': 'ui/AIBadge',
  'components/ai/OfflinePill': 'ui/OfflinePill',
  'components/ai/AIToggle': 'app/AIToggle',
  'components/ai/AuditPanel': 'dev/AuditPanel',
  'components/ai/BriefInput': 'features/intention/BriefInput',
  'components/ai/CandidateCard': 'features/auto-design/CandidateCard',
  'components/ai/FitnessDonut': 'features/auto-design/FitnessDonut',
  'components/ai/TradeoffTable': 'features/auto-design/TradeoffTable',
  'components/ai/GroupNarrative': 'features/recommendations/GroupNarrative',
  'components/ai/EcologistPanel': 'features/ecologist/EcologistPanel',
  'components/catalogue/CategoryTabs': 'features/catalogue/CategoryTabs',
  'components/catalogue/WildlifeCard': 'features/catalogue/WildlifeCard',
  'components/catalogue/SelectionTray': 'features/catalogue/SelectionTray',
  'components/recommendations/RecCard': 'features/recommendations/RecCard',
  'components/recommendations/RecGroup': 'features/recommendations/RecGroup',
  'components/recommendations/ConflictBanner': 'features/recommendations/ConflictBanner',
  'components/recommendations/WaterTargetGauge': 'features/recommendations/WaterTargetGauge',
  'components/recommendations/MiniPreview': 'features/recommendations/MiniPreview',
  'components/simulation/CanvasHost': 'features/simulation/CanvasHost',
  'components/simulation/PlaybackControls': 'features/simulation/PlaybackControls',
  'components/simulation/RangePicker': 'features/simulation/RangePicker',
  'components/simulation/SeasonBadge': 'features/simulation/SeasonBadge',
  'components/simulation/TimelineSlider': 'features/simulation/TimelineSlider',
  'components/simulation/InspectorPopover': 'features/simulation/InspectorPopover',
  'components/screens/EnvironmentScreen': 'features/environment/EnvironmentScreen',
  'components/screens/IntentionScreen': 'features/intention/IntentionScreen',
  'components/screens/AutoDesignScreen': 'features/auto-design/AutoDesignScreen',
  'components/screens/WildlifeCatalogueScreen': 'features/catalogue/WildlifeCatalogueScreen',
  'components/screens/RecommendationScreen': 'features/recommendations/RecommendationScreen',
  'components/screens/SimulationScreen': 'features/simulation/SimulationScreen',
  'components/dev/OptBench': 'dev/OptBench',
  'components/dev/SpriteGallery': 'dev/SpriteGallery',
};

function walk(d) {
  let r = [];
  for (const e of readdirSync(d)) {
    const p = path.join(d, e);
    if (statSync(p).isDirectory()) r = r.concat(walk(p));
    else if (/\.(ts|tsx)$/.test(e)) r.push(p);
  }
  return r;
}

/** Resolve a relative import to its src-relative module path (no ext), or null. */
function resolveModule(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const cand of [base + '.ts', base + '.tsx', path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (existsSync(cand)) {
      const noExt = cand.replace(/\/index\.tsx?$/, '').replace(/\.tsx?$/, '');
      return path.relative(SRC, noExt).split(path.sep).join('/');
    }
  }
  return null;
}

const IMPORT_RE = /(\bimport\b[^'"]*?\bfrom\s*|\bexport\b[^'"]*?\bfrom\s*|\bimport\s*)(['"])(\.[^'"]+)\2/g;

let rewrites = 0;
for (const file of walk(SRC)) {
  let src = readFileSync(file, 'utf8');
  const out = src.replace(IMPORT_RE, (m, pre, q, spec) => {
    const mod = resolveModule(file, spec);
    if (!mod) return m; // asset (.css) or unresolved → leave
    const mapped = MOVE[mod] ?? mod;
    return `${pre}${q}@/${mapped}${q}`;
  });
  if (out !== src) {
    writeFileSync(file, out);
    rewrites++;
  }
}
console.log(`rewrote imports in ${rewrites} files`);

// Physically move files.
let moves = 0;
for (const [oldRel, newRel] of Object.entries(MOVE)) {
  for (const ext of ['.ts', '.tsx']) {
    const oldPath = path.join(SRC, oldRel + ext);
    if (existsSync(oldPath)) {
      const newPath = path.join(SRC, newRel + ext);
      mkdirSync(path.dirname(newPath), { recursive: true });
      renameSync(oldPath, newPath);
      moves++;
    }
  }
}
console.log(`moved ${moves} files`);
