/** Centralised TanStack Query keys (spec §2.1) — stable, typo-proof. */
export const queryKeys = {
  designs: ['designs'] as const,
  design: (id: string) => ['designs', id] as const,
  catalogue: ['catalogue'] as const,
};
