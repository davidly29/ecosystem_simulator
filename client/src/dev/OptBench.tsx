import { useMemo } from 'react';
import type { DesignBrief, EcosystemConfig, EnvironmentType, Intention } from '@ecotank/shared';
import { generateCandidates } from '@ecotank/shared';

/**
 * Hidden optimiser benchmark (§A9 step 14): `?optbench=1`. Generates candidates
 * for all 6 (environment × intention) pairs and prints fitness + timing,
 * enforcing the 150 ms budget.
 */
const ENVS: EnvironmentType[] = ['tank', 'pond'];
const INTENTS: Intention[] = ['sustainability', 'wildlife', 'aesthetic'];

export function OptBench() {
  const rows = useMemo(() => {
    return ENVS.flatMap((env) =>
      INTENTS.map((intention) => {
        const config: EcosystemConfig = {
          environment: env,
          intention,
          volumeLitres: env === 'pond' ? 4000 : 120,
          selectedWildlife: [],
          acceptedRecommendations: { substrateId: null, plantIds: [], companionIds: [], featureIds: [] },
          seed: 4242,
        };
        const brief: DesignBrief = { preferences: {}, unparsed: [] };
        const t0 = performance.now();
        const cands = generateCandidates(brief, config, 3);
        const ms = performance.now() - t0;
        return { env, intention, ms, cands };
      }),
    );
  }, []);

  return (
    <div className="h-full overflow-y-auto bg-paper p-8 font-mono text-xs">
      <h1 className="mb-4 font-sans text-2xl font-extrabold">Optimiser Benchmark</h1>
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-ink/20 text-left">
            <th className="py-1 pr-4">env / intention</th>
            <th className="py-1 pr-4">time</th>
            <th className="py-1">candidates (fitness · species · plants · viable)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.env}-${r.intention}`} className="border-b border-ink/10">
              <td className="py-1 pr-4 font-bold">{r.env} / {r.intention}</td>
              <td className={`py-1 pr-4 ${r.ms < 150 ? 'text-emerald-600' : 'text-red-600 font-bold'}`}>
                {r.ms.toFixed(1)} ms {r.ms < 150 ? '✓' : '✗ OVER BUDGET'}
              </td>
              <td className="py-1">
                {r.cands.map((c) => (
                  <span key={c.id} className="mr-3">
                    {c.fitness.total} · {c.config.selectedWildlife.length + c.config.acceptedRecommendations.companionIds.length}sp · {c.config.acceptedRecommendations.plantIds.length}pl · {c.recommendations.viable ? '✓' : '✗'}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
