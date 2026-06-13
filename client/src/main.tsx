import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { validateData } from '@ecotank/shared';
import { AppProviders } from '@/app/providers';
import { initSession } from '@/lib/api';
import { reportWebVitals } from '@/lib/rum';
import { BACKEND_ENABLED } from '@/lib/featureFlags';
import { DevRoute } from '@/dev/DevRoute';

// Dev-time integrity check: assert every cross-reference id resolves (§8 step 2).
if (import.meta.env.DEV) {
  validateData();
}

// Full mode only: issue the device token so saved-design calls are ready (§2.4).
// In the default Lightweight build there is no backend, so nothing leaves the page.
if (BACKEND_ENABLED) {
  void initSession();
}

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

// Hidden dev surfaces: ?gallery=1 (sprite QA), ?optbench=1 (optimiser timing).
const devSurface = new URLSearchParams(window.location.search).get('gallery')
  ? 'gallery'
  : new URLSearchParams(window.location.search).get('optbench')
    ? 'optbench'
    : null;

createRoot(rootEl).render(
  <StrictMode>{devSurface ? <DevRoute surface={devSurface} /> : <AppProviders />}</StrictMode>,
);

// Real-user Core Web Vitals → /api/rum (§3.1). Production + Full mode only.
if (import.meta.env.PROD && BACKEND_ENABLED) {
  reportWebVitals();
}
