import { useStore } from '@/state/store';
import { clock, seasonLabel } from '@ecotank/shared';

export function TimelineSlider() {
  const simDays = useStore((s) => s.simulation.simDays);
  const range = useStore((s) => s.simulation.rangeDays);
  const environment = useStore((s) => s.config.environment);
  const setSimDays = useStore((s) => s.setSimDays);

  // Tick marks: weeks for short ranges, months for long ones.
  const monthly = range >= 90;
  const step = monthly ? 30 : 7;
  const ticks: number[] = [];
  for (let d = 0; d <= range; d += step) ticks.push(d);

  // Accessible value text (§3.2): "Day 142, Summer" / "Week 5".
  const day = Math.floor(simDays);
  const valueText =
    environment === 'tank'
      ? `Week ${Math.floor(day / 7) + 1}`
      : `Day ${day}, ${seasonLabel(clock(simDays).season)}`;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <input
        type="range"
        min={0}
        max={range}
        step={0.25}
        value={simDays}
        onChange={(e) => setSimDays(Number(e.target.value))}
        aria-label="Simulation timeline"
        aria-valuetext={valueText}
        className="ecotank-slider w-full"
      />
      <div className="relative h-3 w-full" aria-hidden="true">
        {ticks.map((d) => (
          <span
            key={d}
            className="absolute -translate-x-1/2 text-[9px] text-ink/40"
            style={{ left: `${(d / range) * 100}%` }}
          >
            {monthly ? `${Math.round(d / 30)}m` : `${Math.round(d / 7)}w`}
          </span>
        ))}
      </div>
    </div>
  );
}
