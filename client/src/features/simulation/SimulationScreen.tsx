import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useStore } from '@/state/store';
import { PATHS } from '@/app/routes';
import type { PickInfo } from '@/render/Renderer';
import { CanvasHost } from '@/features/simulation/CanvasHost';
import { PlaybackControls } from '@/features/simulation/PlaybackControls';
import { TimelineSlider } from '@/features/simulation/TimelineSlider';
import { RangePicker } from '@/features/simulation/RangePicker';
import { SeasonBadge } from '@/features/simulation/SeasonBadge';
import { InspectorPopover } from '@/features/simulation/InspectorPopover';
import { EcologistPanel } from '@/features/ecologist/EcologistPanel';

export function SimulationScreen() {
  const navigate = useNavigate();
  const aiEnabled = useStore((s) => s.aiEnabled);
  const hasContent = useStore(
    (s) => s.config.selectedWildlife.length + s.config.acceptedRecommendations.plantIds.length > 0,
  );
  const [pick, setPick] = useState<PickInfo | null>(null);
  const [showEcologist, setShowEcologist] = useState(false);

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
        <div className="relative min-h-0 flex-1 bg-[#1c1c1c]" onClick={() => setPick(null)}>
          <CanvasHost onPick={setPick} />
          {!hasContent && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="rounded-lg bg-black/40 px-4 py-2 text-sm text-white/80">
                Nothing stocked yet — go back and add wildlife &amp; plants.
              </p>
            </div>
          )}
          <button
            onClick={() => navigate({ to: PATHS.recommendations })}
            className="absolute left-4 top-4 rounded-lg bg-paper/85 px-3 py-1.5 text-sm font-semibold text-ink shadow hover:bg-paper"
          >
            ← Edit ecosystem
          </button>
          {aiEnabled && !showEcologist && (
            <button
              onClick={() => setShowEcologist(true)}
              className="absolute right-4 top-4 flex items-center gap-1.5 rounded-lg bg-paper/85 px-3 py-1.5 text-sm font-semibold text-ink shadow hover:bg-paper"
            >
              🪶 Ask the Ecologist
            </button>
          )}
        </div>
        {aiEnabled && showEcologist && <EcologistPanel onClose={() => setShowEcologist(false)} />}
      </div>

      {pick && <InspectorPopover pick={pick} onClose={() => setPick(null)} />}

      {/* Bottom control bar (96px) */}
      <div className="flex h-24 flex-shrink-0 items-center gap-4 border-t border-ink/10 bg-paper/95 px-6">
        <PlaybackControls />
        <TimelineSlider />
        <RangePicker />
        <SeasonBadge />
      </div>
    </div>
  );
}
