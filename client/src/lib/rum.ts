import { onLCP, onINP, onCLS, onFCP, onTTFB, type Metric } from 'web-vitals';
import type { RumEvent } from '@ecotank/shared';

/**
 * Real-user monitoring (spec §3.1): report Core Web Vitals from real sessions to
 * the backend. Uses sendBeacon so it never blocks unload. Lab Lighthouse-CI
 * catches regressions pre-merge; RUM catches what labs miss.
 */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

function send(metric: Metric): void {
  const body: RumEvent = {
    metric: metric.name as RumEvent['metric'],
    value: Math.round(metric.value * 1000) / 1000,
    rating: metric.rating,
    route: window.location.pathname,
    navigationType: metric.navigationType,
  };
  const json = JSON.stringify(body);
  if (navigator.sendBeacon) {
    navigator.sendBeacon(`${BASE}/api/rum`, new Blob([json], { type: 'application/json' }));
  } else {
    void fetch(`${BASE}/api/rum`, { method: 'POST', body: json, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  }
}

export function reportWebVitals(): void {
  onLCP(send);
  onINP(send);
  onCLS(send);
  onFCP(send);
  onTTFB(send);
}
