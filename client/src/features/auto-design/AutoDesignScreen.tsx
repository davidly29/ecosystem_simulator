import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useStore } from '@/state/store';
import { PATHS } from '@/app/routes';
import type { DesignBrief } from '@ecotank/shared';
import { getWildlife, getPlant } from '@ecotank/shared';
import { CandidateCard } from '@/features/auto-design/CandidateCard';
import { useOptimiser } from '@/features/auto-design/useOptimiser';
import { Button } from '@/ui/Button';

export function AutoDesignScreen() {
  const navigate = useNavigate();
  const brief = useStore((s) => s.designBrief);
  const config = useStore((s) => s.config);
  const optSeed = useStore((s) => s.optSeed);
  const updateBrief = useStore((s) => s.updateBrief);
  const regenerate = useStore((s) => s.regenerate);
  const acceptCandidate = useStore((s) => s.acceptCandidate);
  const customiseCandidate = useStore((s) => s.customiseCandidate);

  // Beam search runs off the main thread (§2.3) → protects INP.
  const { candidates, loading } = useOptimiser(brief, config, optSeed);

  const [selected, setSelected] = useState(0);

  const chips = brief ? buildChips(brief) : [];

  const removeChip = (mutate: (b: DesignBrief) => DesignBrief) => {
    if (!brief) return;
    updateBrief(mutate(structuredClone(brief)));
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col px-6 py-4">
      <div className="mb-3">
        <h2 className="text-xl font-extrabold">Three designs for you</h2>
        <p className="text-sm text-ink/55">Tweak the constraints to re-roll instantly, or pick one to refine.</p>
      </div>

      {/* Constraint chips */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button
            key={chip.key}
            onClick={() => removeChip(chip.remove)}
            className="group inline-flex items-center gap-1 rounded-full bg-water-dark/10 px-3 py-1 text-xs font-semibold text-water-dark hover:bg-water-dark/20"
          >
            {chip.label}
            <span className="text-water-dark/50 group-hover:text-water-dark">✕</span>
          </button>
        ))}
        {chips.length === 0 && (
          <span className="text-xs text-ink/45">No specific constraints — designing from your intention.</span>
        )}
        {brief && brief.unparsed.length > 0 && (
          <span className="text-xs italic text-ink/40">
            couldn't act on: {brief.unparsed.join(', ')}
          </span>
        )}
      </div>

      {/* Candidates */}
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto">
        {loading ? (
          // Skeletons at final dimensions (§3.1 CLS): reserve the card grid.
          <div className="grid grid-cols-1 gap-4 pb-4 md:grid-cols-3" aria-busy="true" aria-label="Generating designs">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-xl border border-ink/10 bg-ink/5" />
            ))}
          </div>
        ) : candidates.length === 0 ? (
          <p className="mt-10 text-center text-sm text-ink/45">
            No viable design could be built from these constraints — try relaxing one.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 pb-4 md:grid-cols-3">
            {candidates.map((c, i) => (
              <CandidateCard
                key={c.id}
                candidate={c}
                selected={selected === i}
                onSelect={() => setSelected(i)}
                onUse={() => {
                  acceptCandidate(c.config);
                  navigate({ to: PATHS.recommendations });
                }}
                onCustomise={() => {
                  customiseCandidate(c.config);
                  navigate({ to: PATHS.catalogue });
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-3 flex flex-shrink-0 items-center justify-between border-t border-ink/10 pt-3">
        <Button variant="subtle" onClick={regenerate}>🎲 Regenerate</Button>
        <button onClick={() => navigate({ to: PATHS.catalogue })} className="text-sm font-semibold text-ink/55 hover:text-ink">
          Skip — I'll build manually
        </button>
      </div>
    </div>
  );
}

interface Chip {
  key: string;
  label: string;
  remove: (b: DesignBrief) => DesignBrief;
}

function buildChips(brief: DesignBrief): Chip[] {
  const chips: Chip[] = [];
  const p = brief.preferences;

  if (p.maintenanceEffort) {
    chips.push({ key: 'effort', label: `🔧 ${p.maintenanceEffort} effort`, remove: (b) => ({ ...b, preferences: { ...b.preferences, maintenanceEffort: undefined } }) });
  }
  if (p.visualStyle) {
    chips.push({ key: 'style', label: `🎨 ${p.visualStyle}`, remove: (b) => ({ ...b, preferences: { ...b.preferences, visualStyle: undefined } }) });
  }
  for (const cat of p.biodiversityFocus ?? []) {
    chips.push({ key: `focus-${cat}`, label: `🐸 ${cat} focus`, remove: (b) => ({ ...b, preferences: { ...b.preferences, biodiversityFocus: (b.preferences.biodiversityFocus ?? []).filter((c) => c !== cat) } }) });
  }
  if (p.childSafe) {
    chips.push({ key: 'child', label: '👶 child-safe', remove: (b) => ({ ...b, preferences: { ...b.preferences, childSafe: undefined } }) });
  }
  for (const id of brief.mustIncludeWildlifeIds ?? []) {
    chips.push({ key: `inc-${id}`, label: `＋ ${safeName(id, 'w')}`, remove: (b) => ({ ...b, mustIncludeWildlifeIds: (b.mustIncludeWildlifeIds ?? []).filter((x) => x !== id) }) });
  }
  for (const id of brief.mustExcludeWildlifeIds ?? []) {
    chips.push({ key: `exc-${id}`, label: `🚫 no ${safeName(id, 'w')}`, remove: (b) => ({ ...b, mustExcludeWildlifeIds: (b.mustExcludeWildlifeIds ?? []).filter((x) => x !== id) }) });
  }
  for (const id of brief.mustIncludePlantIds ?? []) {
    chips.push({ key: `pl-${id}`, label: `🌿 ${safeName(id, 'p')}`, remove: (b) => ({ ...b, mustIncludePlantIds: (b.mustIncludePlantIds ?? []).filter((x) => x !== id) }) });
  }
  return chips;
}

function safeName(id: string, kind: 'w' | 'p'): string {
  try {
    return kind === 'w' ? getWildlife(id).name : getPlant(id).name;
  } catch {
    return id;
  }
}
