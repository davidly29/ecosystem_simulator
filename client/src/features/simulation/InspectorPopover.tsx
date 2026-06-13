import type { PickInfo } from '@/render/Renderer';
import { getWildlife, getPlant } from '@ecotank/shared';
import { Pill } from '@/ui/Pill';

interface InspectorPopoverProps {
  pick: PickInfo;
  onClose: () => void;
}

/** Click-to-inspect popover with the entity's stats and current state (§4). */
export function InspectorPopover({ pick, onClose }: InspectorPopoverProps) {
  const { hit, clientX, clientY } = pick;
  const left = Math.min(clientX + 12, window.innerWidth - 280);
  const top = Math.min(clientY + 12, window.innerHeight - 220);

  return (
    <div
      className="fixed z-40 w-64 rounded-xl border border-ink/10 bg-paper/95 p-4 shadow-xl backdrop-blur"
      style={{ left, top }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={onClose}
        className="absolute right-2 top-2 text-ink/30 hover:text-ink"
        aria-label="close"
      >
        ✕
      </button>
      {hit.kind === 'wildlife' ? <WildlifeBody id={hit.id} detail={hit.detail} /> : <PlantBody id={hit.id} detail={hit.detail} />}
    </div>
  );
}

function WildlifeBody({ id, detail }: { id: string; detail: string }) {
  const w = getWildlife(id);
  return (
    <>
      <h3 className="pr-5 text-base font-bold leading-tight">{w.name}</h3>
      <p className="text-xs italic text-ink/50">{w.latinName}</p>
      <p className="mt-1 text-xs font-semibold text-water-dark">{detail}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Pill tone="water">pH {w.water.ph[0]}–{w.water.ph[1]}</Pill>
        <Pill tone="earth">{w.water.tempC[0]}–{w.water.tempC[1]}°C</Pill>
        <Pill tone="plant">{w.diet}</Pill>
        <Pill>{w.adultSizeCm} cm</Pill>
        <Pill>zone: {w.swimZone}</Pill>
      </div>
      <p className="mt-2 text-xs leading-snug text-ink/70">{w.description}</p>
    </>
  );
}

function PlantBody({ id, detail }: { id: string; detail: string }) {
  const p = getPlant(id);
  return (
    <>
      <h3 className="pr-5 text-base font-bold leading-tight">{p.name}</h3>
      <p className="text-xs italic text-ink/50">{p.latinName}</p>
      <p className="mt-1 text-xs font-semibold text-plant">{detail}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Pill tone="plant">{p.zone}</Pill>
        <Pill tone="water">O₂ {p.oxygenationScore}/3</Pill>
        <Pill tone="water">filter {p.filtrationScore}/3</Pill>
        <Pill tone="earth">{p.growthRate}</Pill>
        <Pill>light: {p.light}</Pill>
      </div>
      <p className="mt-2 text-xs leading-snug text-ink/70">{p.description}</p>
    </>
  );
}
