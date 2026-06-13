import { describe, it, expect } from 'vitest';
import { tokens } from './tokens';

/**
 * Contrast is encoded into the palette (spec §4.1): this test runs WCAG 2.2
 * contrast maths over the text/background pairings actually used, so an
 * AA-violating token change fails CI by construction.
 */
function luminance(hex: string): number {
  const m = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(m.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const c = tokens.color;
const WHITE = '#FFFFFF';

describe('token contrast (WCAG 2.2 AA)', () => {
  const textOnSurface: Array<[string, string, string]> = [
    ['ink on paper', c.ink, c.paper],
    ['inkMuted on paper', c.inkMuted, c.paper],
    ['ink on surface', c.ink, c.surface],
  ];
  it.each(textOnSurface)('%s ≥ 4.5:1', (_label, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  const whiteText: Array<[string, string]> = [
    ['water500', c.water500],
    ['leaf500', c.leaf500],
    ['danger', c.danger],
    ['warn', c.warn],
  ];
  it.each(whiteText)('white on %s ≥ 4.5:1', (_label, bg) => {
    expect(ratio(WHITE, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('focus ring ≥ 3:1 against paper and surface', () => {
    expect(ratio(c.focus, c.paper)).toBeGreaterThanOrEqual(3);
    expect(ratio(c.focus, c.surface)).toBeGreaterThanOrEqual(3);
  });
});
