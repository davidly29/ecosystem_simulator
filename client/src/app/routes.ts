import type { Screen } from '@/state/store';

/**
 * Route map (spec §2.1). One path per wizard screen; the simulation route carries
 * typed search params so a sim moment is deep-linkable/shareable (§2.3).
 */
export const PATHS: Record<Screen, string> = {
  environment: '/',
  intention: '/intention',
  autodesign: '/auto-design',
  catalogue: '/catalogue',
  recommendations: '/recommendations',
  simulation: '/simulation',
};

/** The five numbered breadcrumb steps (auto-design is the 3a interstitial). */
export const STEP_ORDER: Screen[] = [
  'environment',
  'intention',
  'catalogue',
  'recommendations',
  'simulation',
];

export const STEP_LABELS: Record<Screen, string> = {
  environment: 'Environment',
  intention: 'Intention',
  autodesign: 'Auto-design',
  catalogue: 'Wildlife',
  recommendations: 'Recommendations',
  simulation: 'Simulate',
};

/** Reverse lookup: pathname → Screen (for the breadcrumb's "current step"). */
export function screenForPath(pathname: string): Screen {
  const entry = (Object.entries(PATHS) as [Screen, string][]).find(([, p]) => p === pathname);
  return entry?.[0] ?? 'environment';
}
