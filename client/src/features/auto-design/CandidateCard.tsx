import type { EcosystemCandidate } from '@ecotank/shared';
import { getWildlife, getPlant } from '@ecotank/shared';
import { MiniPreview } from '@/features/recommendations/MiniPreview';
import { FitnessDonut } from '@/features/auto-design/FitnessDonut';
import { TradeoffTable } from '@/features/auto-design/TradeoffTable';
import { Pill } from '@/ui/Pill';
import { Button } from '@/ui/Button';

interface CandidateCardProps {
  candidate: EcosystemCandidate;
  selected: boolean;
  onSelect: () => void;
  onUse: () => void;
  onCustomise: () => void;
}

export function CandidateCard({ candidate, selected, onSelect, onUse, onCustomise }: CandidateCardProps) {
  const wildlife = [
    ...candidate.config.selectedWildlife.map((w) => w.wildlifeId),
    ...candidate.config.acceptedRecommendations.companionIds.map((c) => c.wildlifeId),
  ];
  const plants = candidate.config.acceptedRecommendations.plantIds.map((p) => p.plantId);

  return (
    <div
      onClick={onSelect}
      className={`flex cursor-pointer flex-col gap-3 rounded-2xl border-2 bg-white/60 p-4 transition-all ${
        selected ? 'border-water-dark shadow-lg' : 'border-transparent shadow hover:border-water-dark/40'
      }`}
    >
      <MiniPreview config={candidate.config} />
      <h3 className="text-base font-extrabold leading-tight">{candidate.headline}</h3>
      <FitnessDonut fitness={candidate.fitness} />

      <div>
        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-ink/45">Wildlife</p>
        <div className="flex flex-wrap gap-1">
          {wildlife.map((id) => (
            <Pill key={id} tone="water">{getWildlife(id).name}</Pill>
          ))}
          {wildlife.length === 0 && <span className="text-[11px] text-ink/40">—</span>}
        </div>
      </div>
      <div>
        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-ink/45">Plants</p>
        <div className="flex flex-wrap gap-1">
          {plants.map((id) => (
            <Pill key={id} tone="plant">{getPlant(id).name}</Pill>
          ))}
          {plants.length === 0 && <span className="text-[11px] text-ink/40">—</span>}
        </div>
      </div>

      <TradeoffTable tradeoffs={candidate.tradeoffs} />

      <div className="mt-auto flex flex-col gap-2 pt-1">
        <Button onClick={(e) => { e.stopPropagation(); onUse(); }} className="w-full">
          Use this design →
        </Button>
        <button
          onClick={(e) => { e.stopPropagation(); onCustomise(); }}
          className="text-xs font-semibold text-ink/55 hover:text-ink"
        >
          Customise from here
        </button>
      </div>
    </div>
  );
}
