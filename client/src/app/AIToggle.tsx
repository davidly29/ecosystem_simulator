import { useStore } from '@/state/store';
import { Tooltip } from '@/ui/Tooltip';
import { BACKEND_ENABLED } from '@/lib/featureFlags';

/**
 * Header AI preference toggle. Only shown in Full mode (a backend is configured);
 * in the default Lightweight build there is no AI layer to toggle, so it hides
 * entirely. When shown it is opt-in — AI defaults off (deterministic-first).
 */
export function AIToggle() {
  const aiEnabled = useStore((s) => s.aiEnabled);
  const setAiEnabled = useStore((s) => s.setAiEnabled);

  if (!BACKEND_ENABLED) return null;

  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={() => setAiEnabled(!aiEnabled)}
        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
          aiEnabled ? 'bg-gradient-to-r from-water-light/50 to-plant-light/50 text-water-dark' : 'bg-ink/8 text-ink/50'
        }`}
        aria-pressed={aiEnabled}
      >
        ✨ AI {aiEnabled ? 'on' : 'off'}
      </button>
      <Tooltip label="When AI is on, your brief and chat messages are sent to the Anthropic API. Nothing else leaves your device; no telemetry. Turn off for deterministic-only mode.">
        <span className="cursor-help text-ink/30">ⓘ</span>
      </Tooltip>
    </div>
  );
}
