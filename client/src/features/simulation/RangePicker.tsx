import { useStore } from '@/state/store';
import type { SimulationState } from '@ecotank/shared';

const RANGES: Array<{ days: SimulationState['rangeDays']; label: string }> = [
  { days: 7, label: '1 W' },
  { days: 30, label: '1 M' },
  { days: 90, label: '3 M' },
  { days: 365, label: '1 Y' },
];

export function RangePicker() {
  const range = useStore((s) => s.simulation.rangeDays);
  const setRangeDays = useStore((s) => s.setRangeDays);

  return (
    <div className="flex overflow-hidden rounded-lg border border-ink/15">
      {RANGES.map((r) => (
        <button
          key={r.days}
          onClick={() => setRangeDays(r.days)}
          className={`px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            range === r.days ? 'bg-water-dark text-paper' : 'bg-white/50 text-ink/70 hover:bg-ink/5'
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}
