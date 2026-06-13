import type { ConflictReport, RepairPlan } from '@ecotank/shared';
import { getWildlife } from '@ecotank/shared';
import { AIBadge } from '@/ui/AIBadge';

interface ConflictBannerProps {
  conflicts: ConflictReport[];
  viable: boolean;
  selectedIds: Set<string>;
  onRemove: (wildlifeId: string) => void;
  repairPlans?: RepairPlan[];
  repairPhrasing?: string[] | null;
  onApplyRepair?: (plan: RepairPlan) => void;
}

const KIND_LABEL: Record<ConflictReport['kind'], string> = {
  predation: 'Predation',
  'water-incompatible': 'Water mismatch',
  depth: 'Too shallow',
  environment: 'Wrong environment',
  'group-size': 'Group size',
  bioload: 'Overstocked',
};

export function ConflictBanner({
  conflicts,
  viable,
  selectedIds,
  onRemove,
  repairPlans = [],
  repairPhrasing = null,
  onApplyRepair,
}: ConflictBannerProps) {
  if (conflicts.length === 0) return null;
  const hard = !viable;

  return (
    <div
      className={`rounded-xl border p-4 ${
        hard ? 'border-severity-required/40 bg-severity-required/10' : 'border-severity-recommended/40 bg-severity-recommended/10'
      }`}
    >
      <h3 className={`mb-2 text-sm font-bold ${hard ? 'text-severity-required' : 'text-severity-recommended'}`}>
        {hard ? '⚠ Conflicts must be resolved before simulating' : 'Heads-up — soft warnings'}
      </h3>
      <ul className="space-y-2">
        {conflicts.map((c, i) => (
          <li key={i} className="rounded-lg bg-white/60 p-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="mr-1 rounded bg-ink/10 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                  {KIND_LABEL[c.kind]}
                </span>
                <span className="font-semibold">{c.message}</span>
                <p className="mt-0.5 text-ink/60">{c.resolution}</p>
              </div>
              <div className="flex flex-shrink-0 flex-col gap-1">
                {c.wildlifeIds
                  .filter((id) => selectedIds.has(id))
                  .map((id) => (
                    <button
                      key={id}
                      onClick={() => onRemove(id)}
                      className="whitespace-nowrap rounded bg-severity-required px-2 py-1 text-[10px] font-semibold text-paper hover:opacity-90"
                    >
                      Remove {getWildlife(id).name}
                    </button>
                  ))}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {hard && repairPlans.length > 0 && onApplyRepair && (
        <div className="mt-3 border-t border-severity-required/20 pt-3">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="text-xs font-bold text-severity-required">One-click fixes</span>
            {repairPhrasing && <AIBadge label="AI phrasing" />}
          </div>
          <div className="flex flex-col gap-1.5">
            {repairPlans.map((plan, i) => (
              <div key={plan.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/60 px-2 py-1.5">
                <span className="text-xs text-ink/75">
                  {repairPhrasing ? repairPhrasing[i] : plan.description}
                </span>
                <button
                  onClick={() => onApplyRepair(plan)}
                  className="flex-shrink-0 whitespace-nowrap rounded bg-plant px-2 py-1 text-[10px] font-bold text-paper hover:opacity-90"
                >
                  {plan.description} · fitness {plan.fitnessBefore}→{plan.fitnessAfter}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
