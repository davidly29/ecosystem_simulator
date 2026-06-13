import { useMemo, useState } from 'react';
import { useStore } from '@/state/store';
import { WILDLIFE, getWildlife } from '@ecotank/shared';
import { wouldHardConflict } from '@ecotank/shared';
import { CategoryTabs, type CategoryFilter } from '@/features/catalogue/CategoryTabs';
import { WildlifeCard } from '@/features/catalogue/WildlifeCard';
import { SelectionTray } from '@/features/catalogue/SelectionTray';

export function WildlifeCatalogueScreen() {
  const environment = useStore((s) => s.config.environment);
  const selectedWildlife = useStore((s) => s.config.selectedWildlife);
  const toggleWildlife = useStore((s) => s.toggleWildlife);
  const setCount = useStore((s) => s.setCount);

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');

  const selectedEntities = useMemo(
    () => selectedWildlife.map((s) => getWildlife(s.wildlifeId)),
    [selectedWildlife],
  );
  const selectedIds = useMemo(
    () => new Set(selectedWildlife.map((s) => s.wildlifeId)),
    [selectedWildlife],
  );

  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WILDLIFE.filter((w) => {
      // Hide grey-heron entirely — it is a threat-only entry, never recommendable.
      if (w.id === 'grey-heron') return false;
      if (!w.environments.includes(environment)) return false;
      if (category !== 'all' && w.category !== category) return false;
      if (q && !w.name.toLowerCase().includes(q) && !w.latinName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [environment, category, query]);

  return (
    <div className="flex h-full gap-4 px-6 py-4">
      {/* Left: grid */}
      <div className="flex min-w-0 flex-[3] flex-col">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <CategoryTabs value={category} onChange={setCategory} showBirds={environment === 'pond'} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search species…"
            className="rounded-full border border-ink/15 bg-white/60 px-4 py-1.5 text-sm outline-none focus:border-water-dark"
          />
        </div>

        <div className="scroll-slim min-h-0 flex-1 overflow-y-auto">
          <div className="flex flex-wrap gap-3 pb-4">
            {cards.map((w) => {
              const sel = selectedWildlife.find((s) => s.wildlifeId === w.id);
              const isSel = selectedIds.has(w.id);
              const { conflict, reason } = isSel
                ? { conflict: false, reason: '' }
                : wouldHardConflict(w, selectedEntities);
              return (
                <WildlifeCard
                  key={w.id}
                  entity={w}
                  selected={isSel}
                  count={sel?.count ?? w.minGroupSize}
                  blocked={conflict}
                  blockReason={reason}
                  onToggle={() => toggleWildlife(w.id, w.minGroupSize)}
                  onCount={(n) => setCount(w.id, n)}
                />
              );
            })}
            {cards.length === 0 && (
              <p className="mt-8 text-sm text-ink/40">No species match your filters.</p>
            )}
          </div>
        </div>
      </div>

      {/* Right: sticky tray */}
      <div className="w-[300px] flex-shrink-0">
        <SelectionTray />
      </div>
    </div>
  );
}
