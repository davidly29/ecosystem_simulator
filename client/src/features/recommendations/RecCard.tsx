import type { RecommendationItem, Severity, SpriteSpec } from '@ecotank/shared';
import { SpriteThumb } from '@/ui/SpriteThumb';
import { Stepper } from '@/ui/Stepper';

interface RecCardProps {
  item: RecommendationItem;
  name: string;
  latinName?: string;
  sprite: SpriteSpec;
  accepted: boolean;
  count?: number;
  radio?: boolean; // substrate = single-choice
  onToggle: () => void;
  onCount?: (n: number) => void;
}

const SEVERITY_BADGE: Record<Severity, { label: string; cls: string }> = {
  required: { label: 'Required', cls: 'bg-severity-required text-paper' },
  recommended: { label: 'Recommended', cls: 'bg-severity-recommended text-paper' },
  optional: { label: 'Optional', cls: 'bg-severity-optional text-paper' },
};

export function RecCard({
  item,
  name,
  latinName,
  sprite,
  accepted,
  count,
  radio,
  onToggle,
  onCount,
}: RecCardProps) {
  const badge = SEVERITY_BADGE[item.severity];
  const requiredSkipped = item.severity === 'required' && !accepted;

  return (
    <div
      className={`flex gap-3 rounded-xl border p-3 transition-colors ${
        accepted ? 'border-water-dark/50 bg-white/70' : 'border-ink/10 bg-white/40'
      }`}
    >
      <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-lg bg-water-light/15">
        <SpriteThumb spec={sprite} size={58} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="truncate text-sm font-bold">{name}</h4>
            {latinName && <p className="truncate text-[11px] italic text-ink/45">{latinName}</p>}
          </div>
          <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
            {badge.label}
          </span>
        </div>

        <ul className="mt-1 space-y-0.5">
          {item.reasons.slice(0, 3).map((r, i) => (
            <li key={i} className="flex gap-1 text-[11px] leading-snug text-ink/65">
              <span className="text-plant">•</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>

        <div className="mt-2 flex items-center justify-between">
          {count !== undefined && onCount && accepted ? (
            <Stepper value={count} min={1} onChange={onCount} size="sm" />
          ) : (
            <span />
          )}
          <button
            onClick={onToggle}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
              accepted
                ? 'bg-water-dark text-paper hover:bg-[#244a5c]'
                : 'border border-ink/20 text-ink/70 hover:bg-ink/5'
            }`}
          >
            {accepted ? (radio ? 'Selected' : 'Accepted') : radio ? 'Select' : 'Accept'}
          </button>
        </div>

        {requiredSkipped && (
          <p className="mt-1 text-[11px] font-semibold text-severity-required">
            ⚠ Skipping a required item — your livestock may suffer.
          </p>
        )}
      </div>
    </div>
  );
}
