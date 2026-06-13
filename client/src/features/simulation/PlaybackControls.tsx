import { useStore } from '@/state/store';
import type { SimulationState } from '@ecotank/shared';

const SPEEDS: SimulationState['playbackSpeed'][] = [1, 7, 30];

export function PlaybackControls() {
  const playing = useStore((s) => s.simulation.playing);
  const speed = useStore((s) => s.simulation.playbackSpeed);
  const togglePlaying = useStore((s) => s.togglePlaying);
  const setPlaybackSpeed = useStore((s) => s.setPlaybackSpeed);

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={togglePlaying}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-water-dark text-paper shadow hover:bg-[#244a5c]"
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? '⏸' : '▶'}
      </button>
      <div className="flex overflow-hidden rounded-lg border border-ink/15">
        {SPEEDS.map((sp) => (
          <button
            key={sp}
            onClick={() => setPlaybackSpeed(sp)}
            className={`px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              speed === sp ? 'bg-water-dark text-paper' : 'bg-white/50 text-ink/70 hover:bg-ink/5'
            }`}
          >
            {sp}d/s
          </button>
        ))}
      </div>
    </div>
  );
}
