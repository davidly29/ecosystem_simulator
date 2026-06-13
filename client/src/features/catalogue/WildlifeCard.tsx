import type { WildlifeEntity } from '@ecotank/shared';
import { SpriteThumb } from '@/ui/SpriteThumb';
import { Pill } from '@/ui/Pill';
import { Stepper } from '@/ui/Stepper';
import { Tooltip } from '@/ui/Tooltip';

interface WildlifeCardProps {
  entity: WildlifeEntity;
  selected: boolean;
  count: number;
  blocked: boolean;
  blockReason: string;
  onToggle: () => void;
  onCount: (n: number) => void;
}

export function WildlifeCard({
  entity,
  selected,
  count,
  blocked,
  blockReason,
  onToggle,
  onCount,
}: WildlifeCardProps) {
  const rng = entity.water;
  const card = (
    <button
      disabled={blocked && !selected}
      onClick={onToggle}
      className={`relative flex w-[180px] flex-col items-center rounded-2xl border-2 p-3 text-center transition-all ${
        selected
          ? 'border-water-dark bg-white shadow-md'
          : blocked
            ? 'cursor-not-allowed border-transparent bg-white/30 opacity-50'
            : 'border-transparent bg-white/60 shadow hover:border-water-dark/40'
      }`}
    >
      {blocked && !selected && (
        <span className="absolute right-2 top-2 text-amber-600" title={blockReason}>
          ⚠
        </span>
      )}
      <div className="flex h-[84px] w-[84px] items-center justify-center rounded-full bg-gradient-to-b from-water-light/40 to-water-light/10">
        <SpriteThumb spec={entity.sprite} size={76} />
      </div>
      <h3 className="mt-2 text-sm font-bold leading-tight">{entity.name}</h3>
      <p className="text-[11px] italic text-ink/45" style={{ fontVariant: 'small-caps' }}>
        {entity.latinName}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-1">
        <Pill tone="water" title="pH range">
          pH {rng.ph[0]}–{rng.ph[1]}
        </Pill>
        <Pill tone="earth" title="Temperature range">
          {rng.tempC[0]}–{rng.tempC[1]}°C
        </Pill>
        <Pill tone="plant" title="Minimum group size">
          ×{entity.minGroupSize} min
        </Pill>
      </div>
      {selected && (
        <div className="mt-3 border-t border-ink/10 pt-2">
          <Stepper value={count} min={1} onChange={onCount} size="sm" />
        </div>
      )}
    </button>
  );

  if (blocked && !selected) {
    return <Tooltip label={blockReason}>{card}</Tooltip>;
  }
  return card;
}
