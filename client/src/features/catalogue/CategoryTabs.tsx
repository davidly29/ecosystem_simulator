import type { WildlifeCategory } from '@ecotank/shared';

export type CategoryFilter = WildlifeCategory | 'all';

interface CategoryTabsProps {
  value: CategoryFilter;
  onChange: (value: CategoryFilter) => void;
  showBirds: boolean;
}

const TABS: Array<{ key: CategoryFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'fish', label: 'Fish' },
  { key: 'amphibian', label: 'Amphibians' },
  { key: 'invertebrate', label: 'Invertebrates' },
  { key: 'bird', label: 'Birds' },
];

export function CategoryTabs({ value, onChange, showBirds }: CategoryTabsProps) {
  const tabs = TABS.filter((t) => t.key !== 'bird' || showBirds);
  return (
    <div className="flex flex-wrap gap-1">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
            value === t.key
              ? 'bg-water-dark text-paper'
              : 'bg-ink/5 text-ink/70 hover:bg-ink/10'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
