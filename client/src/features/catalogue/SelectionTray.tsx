import { useNavigate } from '@tanstack/react-router';
import { useStore } from '@/state/store';
import { PATHS } from '@/app/routes';
import { getWildlife } from '@ecotank/shared';
import { bioloadStatus } from '@ecotank/shared';
import { SpriteThumb } from '@/ui/SpriteThumb';
import { Stepper } from '@/ui/Stepper';
import { Button } from '@/ui/Button';

const LEVEL_COLOUR = {
  green: '#5E8C5A',
  amber: '#D9952B',
  red: '#B4471F',
} as const;

export function SelectionTray() {
  const navigate = useNavigate();
  const config = useStore((s) => s.config);
  const setCount = useStore((s) => s.setCount);
  const toggleWildlife = useStore((s) => s.toggleWildlife);
  const goNext = () => navigate({ to: PATHS.recommendations });

  const selected = config.selectedWildlife;
  const status = bioloadStatus(config);
  const pct = Math.min(100, Math.round(status.ratio * 100));

  return (
    <aside className="flex h-full w-full flex-col rounded-2xl border border-ink/10 bg-white/50 p-4">
      <h3 className="text-sm font-bold uppercase tracking-wide text-ink/60">Your selection</h3>

      <div className="scroll-slim mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
        {selected.length === 0 && (
          <p className="mt-6 text-center text-sm text-ink/40">
            Pick wildlife from the catalogue to start building your ecosystem.
          </p>
        )}
        {selected.map((sel) => {
          const w = getWildlife(sel.wildlifeId);
          return (
            <div
              key={sel.wildlifeId}
              className="flex items-center gap-2 rounded-lg bg-white/70 p-2"
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-water-light/20">
                <SpriteThumb spec={w.sprite} size={38} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{w.name}</p>
                <p className="text-[11px] text-ink/45">{(w.bioloadUnits * sel.count).toFixed(1)} waste units</p>
              </div>
              <Stepper value={sel.count} min={1} onChange={(n) => setCount(sel.wildlifeId, n)} size="sm" />
              <button
                onClick={() => toggleWildlife(sel.wildlifeId, sel.count)}
                className="ml-1 text-ink/30 hover:text-severity-required"
                aria-label="remove"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>

      {/* Bioload meter */}
      <div className="mt-3 border-t border-ink/10 pt-3">
        <div className="mb-1 flex items-baseline justify-between text-xs">
          <span className="font-semibold">Bioload</span>
          <span className="text-ink/55">
            {status.load.toFixed(1)} / {status.capacity.toFixed(1)} units
          </span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${pct}%`, backgroundColor: LEVEL_COLOUR[status.level] }}
          />
        </div>
        {status.level === 'red' && (
          <p className="mt-1 text-[11px] text-severity-required">Over capacity — increase volume or reduce stock.</p>
        )}
        {status.level === 'amber' && (
          <p className="mt-1 text-[11px] text-severity-recommended">Approaching capacity — add filtration plants.</p>
        )}
      </div>

      <Button className="mt-3 w-full" disabled={selected.length === 0} onClick={goNext}>
        Analyse my ecosystem →
      </Button>
    </aside>
  );
}
