import { useStore } from '@/state/store';
import { clock, seasonLabel } from '@ecotank/shared';
import type { Season } from '@ecotank/shared';

const SEASON_ICON: Record<Season, string> = {
  spring: '🌱',
  summer: '☀️',
  autumn: '🍂',
  winter: '❄️',
};

export function SeasonBadge() {
  const environment = useStore((s) => s.config.environment);
  const simDays = useStore((s) => s.simulation.simDays);

  const day = Math.floor(simDays);
  if (environment === 'tank') {
    // Tanks: no seasons — show week & growth only.
    const week = Math.floor(day / 7) + 1;
    return (
      <div className="flex items-center gap-2 rounded-lg bg-white/60 px-3 py-1.5 text-sm font-semibold">
        <span>🪴</span>
        <span>Week {week}</span>
      </div>
    );
  }

  const { season } = clock(simDays);
  return (
    <div className="flex items-center gap-2 rounded-lg bg-white/60 px-3 py-1.5 text-sm font-semibold">
      <span>{SEASON_ICON[season]}</span>
      <span>
        Day {day} · {seasonLabel(season)}
      </span>
    </div>
  );
}
