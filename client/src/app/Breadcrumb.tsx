import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useStore } from '@/state/store';
import type { Screen } from '@/state/store';
import { PATHS, STEP_ORDER, STEP_LABELS, screenForPath } from '@/app/routes';

/**
 * Top-bar stepper (§4). Derives the current step from the route and navigates via
 * the router. Forward steps are gated on prerequisites; back is always allowed.
 */
export function Breadcrumb() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const screen = screenForPath(pathname);

  const environmentChosen = useStore((s) => s.environmentChosen);
  const intentionChosen = useStore((s) => s.intentionChosen);
  const hasWildlife = useStore((s) => s.config.selectedWildlife.length > 0);

  const onAutoDesign = screen === 'autodesign';
  // Auto-design (3a) sits between intention and catalogue; treat as catalogue slot.
  const currentIndex = onAutoDesign ? STEP_ORDER.indexOf('catalogue') : STEP_ORDER.indexOf(screen);

  const reachable = (target: Screen): boolean => {
    const i = STEP_ORDER.indexOf(target);
    if (i <= currentIndex) return true;
    if (i >= 1 && !environmentChosen) return false;
    if (i >= 2 && !intentionChosen) return false;
    if (i >= 3 && !hasWildlife) return false;
    return i <= currentIndex + 1;
  };

  return (
    <nav aria-label="Progress" className="flex items-center gap-1 text-sm">
      {onAutoDesign && (
        <span className="mr-1 rounded-full bg-water700/15 px-2 py-0.5 text-[11px] font-bold text-water700">
          3a · Auto-design
        </span>
      )}
      {STEP_ORDER.map((s, i) => {
        const active = s === screen;
        const done = i < currentIndex;
        const canGo = reachable(s);
        return (
          <div key={s} className="flex items-center">
            {i > 0 && <span className="mx-1 text-ink/30">›</span>}
            <button
              disabled={!canGo}
              aria-current={active ? 'step' : undefined}
              onClick={() => canGo && navigate({ to: PATHS[s] })}
              className={`flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
                active
                  ? 'font-bold text-water700'
                  : canGo
                    ? 'text-ink/70 hover:bg-ink/5'
                    : 'cursor-not-allowed text-ink/30'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                  active
                    ? 'bg-water700 text-paper'
                    : done
                      ? 'bg-plant text-paper'
                      : 'bg-ink/10 text-ink/50'
                }`}
              >
                {i + 1}
              </span>
              <span className="hidden md:inline">{STEP_LABELS[s]}</span>
            </button>
          </div>
        );
      })}
    </nav>
  );
}
