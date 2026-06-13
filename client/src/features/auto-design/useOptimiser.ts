import { useEffect, useMemo, useRef, useState } from 'react';
import { generateCandidates, type DesignBrief, type EcosystemConfig, type EcosystemCandidate } from '@ecotank/shared';
import type { OptimiserRequest, OptimiserResponse } from '@/features/auto-design/optimiser.worker';

/**
 * Runs the beam-search optimiser in a Web Worker (spec §2.3). Returns candidates
 * + a loading flag so the UI can show skeletons at final dimensions (no CLS).
 * Falls back to a synchronous run if Workers are unavailable (tests/SSR).
 */
export function useOptimiser(
  brief: DesignBrief | null,
  baseConfig: EcosystemConfig,
  optSeed: number,
  n = 3,
): { candidates: EcosystemCandidate[]; loading: boolean; ms: number } {
  const [candidates, setCandidates] = useState<EcosystemCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [ms, setMs] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  const reqId = useRef(0);

  // Stable key so we only recompute when the meaningful inputs change.
  const key = useMemo(
    () => JSON.stringify({ brief, env: baseConfig.environment, intention: baseConfig.intention, vol: baseConfig.volumeLitres, optSeed }),
    [brief, baseConfig.environment, baseConfig.intention, baseConfig.volumeLitres, optSeed],
  );

  useEffect(() => {
    if (typeof Worker === 'undefined') return; // fallback path handles it below
    workerRef.current = new Worker(new URL('./optimiser.worker.ts', import.meta.url), { type: 'module' });
    const worker = workerRef.current;
    worker.onmessage = (e: MessageEvent<OptimiserResponse>) => {
      if (e.data.id !== reqId.current) return; // ignore stale result
      setCandidates(e.data.candidates);
      setMs(e.data.ms);
      setLoading(false);
    };
    return () => worker.terminate();
  }, []);

  useEffect(() => {
    if (!brief) return;
    const id = ++reqId.current;
    setLoading(true);
    if (workerRef.current) {
      const req: OptimiserRequest = { id, brief, baseConfig, n, optSeed };
      workerRef.current.postMessage(req);
    } else {
      // No Worker (test env): run synchronously.
      const t0 = performance.now();
      const result = generateCandidates(brief, baseConfig, n, optSeed);
      setCandidates(result);
      setMs(performance.now() - t0);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { candidates, loading, ms };
}
