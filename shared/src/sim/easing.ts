/**
 * Easing & oscillator library (§6). ~60 lines, zero deps. Used by the renderer
 * (sway, ripple, tail-beats) and by snapshot colour lerping.
 */

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Sine oscillator: sin(2πf·t + φ). */
export function osc(t: number, freq: number, phase: number): number {
  return Math.sin(2 * Math.PI * freq * t + phase);
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): RGB {
  const m = hex.replace('#', '');
  return {
    r: parseInt(m.slice(0, 2), 16),
    g: parseInt(m.slice(2, 4), 16),
    b: parseInt(m.slice(4, 6), 16),
  };
}

function toHex(n: number): string {
  const v = Math.max(0, Math.min(255, Math.round(n)));
  return v.toString(16).padStart(2, '0');
}

/** Linear interpolate two hex colours. */
export function lerpColor(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const u = clamp01(t);
  return `#${toHex(lerp(a.r, b.r, u))}${toHex(lerp(a.g, b.g, u))}${toHex(lerp(a.b, b.b, u))}`;
}

/** Hex → "rgba(r,g,b,a)" string for overlay tints. */
export function rgba(hex: string, alpha: number): string {
  const c = hexToRgb(hex);
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
}
