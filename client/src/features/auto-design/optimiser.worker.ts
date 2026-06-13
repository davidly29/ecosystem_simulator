/// <reference lib="webworker" />
import { generateCandidates, type DesignBrief, type EcosystemConfig, type EcosystemCandidate } from '@ecotank/shared';

/**
 * Optimiser Web Worker (spec §2.3, §3.1). Runs the deterministic beam search off
 * the main thread so the ≤150ms search never blocks input → protects INP. The
 * engine is identical to the server's (it lives in @ecotank/shared).
 */
export interface OptimiserRequest {
  id: number;
  brief: DesignBrief;
  baseConfig: EcosystemConfig;
  n: number;
  optSeed: number;
}
export interface OptimiserResponse {
  id: number;
  candidates: EcosystemCandidate[];
  ms: number;
}

self.onmessage = (e: MessageEvent<OptimiserRequest>) => {
  const { id, brief, baseConfig, n, optSeed } = e.data;
  const t0 = performance.now();
  const candidates = generateCandidates(brief, baseConfig, n, optSeed);
  const res: OptimiserResponse = { id, candidates, ms: performance.now() - t0 };
  (self as DedicatedWorkerGlobalScope).postMessage(res);
};
