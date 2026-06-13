import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useStore } from '@/state/store';
import { PATHS } from '@/app/routes';
import { getWildlife, getPlant, getSubstrate, getFeature } from '@ecotank/shared';
import { buildRecommendations } from '@ecotank/shared';
import { repair } from '@ecotank/shared';
import { Button } from '@/ui/Button';
import { WaterTargetGauge } from '@/features/recommendations/WaterTargetGauge';
import { ConflictBanner } from '@/features/recommendations/ConflictBanner';
import { RecGroup } from '@/features/recommendations/RecGroup';
import { RecCard } from '@/features/recommendations/RecCard';
import { MiniPreview } from '@/features/recommendations/MiniPreview';
import { GroupNarrative } from '@/features/recommendations/GroupNarrative';

export function RecommendationScreen() {
  const navigate = useNavigate();
  const config = useStore((s) => s.config);
  const toggleWildlife = useStore((s) => s.toggleWildlife);
  const setAcceptedAll = useStore((s) => s.setAcceptedAll);
  const setAcceptedSubstrate = useStore((s) => s.setAcceptedSubstrate);
  const toggleAcceptedPlant = useStore((s) => s.toggleAcceptedPlant);
  const setAcceptedPlantCount = useStore((s) => s.setAcceptedPlantCount);
  const toggleAcceptedCompanion = useStore((s) => s.toggleAcceptedCompanion);
  const setAcceptedCompanionCount = useStore((s) => s.setAcceptedCompanionCount);
  const toggleAcceptedFeature = useStore((s) => s.toggleAcceptedFeature);
  const applyConfig = useStore((s) => s.applyConfig);
  const goNext = () => navigate({ to: PATHS.simulation });

  const recSet = useMemo(() => buildRecommendations(config), [config]);
  // F5 repair plans are deterministic (engine/repair); their descriptions are
  // already human-readable, so no model call is needed here (§2.5 has no repair
  // endpoint — AI assists, never decides).
  const repairPlans = useMemo(() => (recSet.viable ? [] : repair(config)), [recSet.viable, config]);
  const repairPhrasing: string[] | null = null;
  const accepted = config.acceptedRecommendations;
  const species = useMemo(
    () => config.selectedWildlife.map((s) => getWildlife(s.wildlifeId)),
    [config.selectedWildlife],
  );
  const selectedIds = useMemo(
    () => new Set(config.selectedWildlife.map((s) => s.wildlifeId)),
    [config.selectedWildlife],
  );

  const acceptedIsEmpty =
    accepted.substrateId === null &&
    accepted.plantIds.length === 0 &&
    accepted.companionIds.length === 0 &&
    accepted.featureIds.length === 0;

  // Pre-accept required + recommended items on first entry (idempotent).
  const recKey = useMemo(
    () =>
      [
        recSet.substrate.map((s) => s.targetId).join(','),
        recSet.plants.map((p) => `${p.targetId}:${p.severity}`).join(','),
        recSet.features.map((f) => f.targetId).join(','),
      ].join('|'),
    [recSet],
  );
  useEffect(() => {
    if (!acceptedIsEmpty) return;
    const sub =
      recSet.substrate.find((s) => s.severity !== 'optional') ?? recSet.substrate[0] ?? null;
    setAcceptedAll({
      substrateId: sub ? sub.targetId : null,
      plantIds: recSet.plants
        .filter((p) => p.severity !== 'optional')
        .map((p) => ({ plantId: p.targetId, count: p.count ?? 1 })),
      companionIds: recSet.companions
        .filter((c) => c.severity === 'recommended')
        .map((c) => ({ wildlifeId: c.targetId, count: c.count ?? 1 })),
      featureIds: recSet.features.filter((f) => f.severity !== 'optional').map((f) => f.targetId),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acceptedIsEmpty, recKey]);

  const [tipsOpen, setTipsOpen] = useState(true);

  const isPlantAccepted = (id: string) => accepted.plantIds.some((p) => p.plantId === id);
  const plantCount = (id: string) => accepted.plantIds.find((p) => p.plantId === id)?.count ?? 1;
  const isCompanionAccepted = (id: string) => accepted.companionIds.some((c) => c.wildlifeId === id);
  const companionCount = (id: string) =>
    accepted.companionIds.find((c) => c.wildlifeId === id)?.count ?? 1;

  return (
    <div className="flex h-full gap-5 px-6 py-4">
      {/* Left: recommendation stack */}
      <div className="scroll-slim min-w-0 flex-[3] space-y-4 overflow-y-auto pr-1">
        <WaterTargetGauge species={species} target={recSet.waterTarget} />

        <ConflictBanner
          conflicts={recSet.conflicts}
          viable={recSet.viable}
          selectedIds={selectedIds}
          onRemove={(id) => {
            const sel = config.selectedWildlife.find((s) => s.wildlifeId === id);
            if (sel) toggleWildlife(id, sel.count);
          }}
          repairPlans={repairPlans}
          repairPhrasing={repairPhrasing}
          onApplyRepair={(plan) => applyConfig(plan.config)}
        />

        {/* ① Substrate (radio) */}
        <RecGroup index={1} title="Substrate" count={recSet.substrate.length}>
          <GroupNarrative group="substrate" rec={recSet} intention={config.intention}>
          {recSet.substrate.map((item) => {
            const sub = getSubstrate(item.targetId);
            return (
              <RecCard
                key={item.targetId}
                item={item}
                name={sub.name}
                sprite={{ kind: 'feature', bodyHex: sub.colour, accentHex: sub.colour, sizeU: 90, params: { feature: 1, litter: 1 } }}
                accepted={accepted.substrateId === item.targetId}
                radio
                onToggle={() =>
                  setAcceptedSubstrate(accepted.substrateId === item.targetId ? null : item.targetId)
                }
              />
            );
          })}
          </GroupNarrative>
        </RecGroup>

        {/* ② Plants */}
        <RecGroup index={2} title="Plants" count={recSet.plants.length}>
          <GroupNarrative group="plants" rec={recSet} intention={config.intention}>
          {recSet.plants.map((item) => {
            const plant = getPlant(item.targetId);
            return (
              <RecCard
                key={item.targetId}
                item={item}
                name={plant.name}
                latinName={plant.latinName}
                sprite={plant.sprite}
                accepted={isPlantAccepted(item.targetId)}
                count={plantCount(item.targetId)}
                onToggle={() => toggleAcceptedPlant(item.targetId, item.count ?? 1)}
                onCount={(n) => setAcceptedPlantCount(item.targetId, n)}
              />
            );
          })}
          </GroupNarrative>
        </RecGroup>

        {/* ③ Companion species */}
        <RecGroup index={3} title="Companion species" count={recSet.companions.length}>
          {recSet.companions.length === 0 && (
            <p className="text-sm text-ink/40">No compatible companions fit the remaining capacity.</p>
          )}
          <GroupNarrative group="companions" rec={recSet} intention={config.intention}>
          {recSet.companions.map((item) => {
            const w = getWildlife(item.targetId);
            return (
              <RecCard
                key={item.targetId}
                item={item}
                name={w.name}
                latinName={w.latinName}
                sprite={w.sprite}
                accepted={isCompanionAccepted(item.targetId)}
                count={companionCount(item.targetId)}
                onToggle={() => toggleAcceptedCompanion(item.targetId, item.count ?? 1)}
                onCount={(n) => setAcceptedCompanionCount(item.targetId, n)}
              />
            );
          })}
          </GroupNarrative>
        </RecGroup>

        {/* ④ Habitat features */}
        <RecGroup index={4} title="Habitat features" count={recSet.features.length}>
          {recSet.features.length === 0 && (
            <p className="text-sm text-ink/40">No special features needed for this selection.</p>
          )}
          <GroupNarrative group="features" rec={recSet} intention={config.intention}>
          {recSet.features.map((item) => {
            const f = getFeature(item.targetId);
            return (
              <RecCard
                key={item.targetId}
                item={item}
                name={f.name}
                sprite={f.sprite}
                accepted={accepted.featureIds.includes(item.targetId)}
                onToggle={() => toggleAcceptedFeature(item.targetId)}
              />
            );
          })}
          </GroupNarrative>
        </RecGroup>

        {/* Maintenance tips */}
        <section className="rounded-xl border border-ink/10 bg-white/30">
          <button
            onClick={() => setTipsOpen((o) => !o)}
            className="flex w-full items-center justify-between px-4 py-3 font-bold"
          >
            <span>Maintenance tips</span>
            <span className="text-ink/40">{tipsOpen ? '▾' : '▸'}</span>
          </button>
          {tipsOpen && (
            <ul className="space-y-1.5 px-4 pb-4">
              {recSet.maintenanceTips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-sm text-ink/70">
                  <span className="text-plant">✓</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Right: live mini-preview */}
      <div className="flex w-[40%] flex-shrink-0 flex-col gap-3">
        <MiniPreview config={config} />
        <p className="text-center text-xs text-ink/45">
          Live preview of your accepted set (rendered at ~4 months of growth).
        </p>
        <Button disabled={!recSet.viable} onClick={goNext} className="w-full">
          Build &amp; simulate →
        </Button>
        {!recSet.viable && (
          <p className="text-center text-xs text-severity-required">
            Resolve the conflicts above to continue.
          </p>
        )}
      </div>
    </div>
  );
}
