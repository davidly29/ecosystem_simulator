// Pure recommendation/optimisation engine (v1.0 §7 + Addendum §A5).
// Lives in `shared` so BOTH the client (Web Worker optimiser, §2.3) and the
// server (F4 what-if: detectConflicts + fitness, §5.3) run the identical
// deterministic engine. Imports nothing from client/render/server.
export * from './ranges';
export * from './bioload';
export * from './conflicts';
export * from './scoring';
export * from './recommend';
export * from './fitness';
export * from './optimizer';
export * from './repair';
