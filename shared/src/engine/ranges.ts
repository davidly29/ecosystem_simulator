import type { Range } from '../core';

/** True if two inclusive ranges overlap at all. */
export function rangesOverlap(a: Range, b: Range): boolean {
  return a[0] <= b[1] && b[0] <= a[1];
}

/** Intersection of two ranges, or null if disjoint. */
export function intersectRange(a: Range, b: Range): Range | null {
  const lo = Math.max(a[0], b[0]);
  const hi = Math.min(a[1], b[1]);
  return lo <= hi ? [lo, hi] : null;
}

/** Intersection of many ranges. Returns null if any pair is disjoint. */
export function intersectAll(ranges: Range[]): Range | null {
  if (ranges.length === 0) return null;
  let acc: Range | null = ranges[0]!;
  for (let i = 1; i < ranges.length; i++) {
    if (acc === null) return null;
    acc = intersectRange(acc, ranges[i]!);
  }
  return acc;
}

/** Midpoint of a range. */
export function midpoint(r: Range): number {
  return (r[0] + r[1]) / 2;
}

/** Width of a range (0 if inverted/empty). */
export function rangeWidth(r: Range): number {
  return Math.max(0, r[1] - r[0]);
}

/** Per-axis "[max(mins), min(maxes)]" intersection across selected species. */
export function selectedEnvelope<T>(
  items: T[],
  pick: (t: T) => Range,
): Range {
  if (items.length === 0) return [0, 0];
  let lo = -Infinity;
  let hi = Infinity;
  for (const it of items) {
    const r = pick(it);
    lo = Math.max(lo, r[0]);
    hi = Math.min(hi, r[1]);
  }
  return [lo, hi];
}

/** Per-axis union "[min(mins), max(maxes)]" across selected species. */
export function selectedUnion<T>(items: T[], pick: (t: T) => Range): Range {
  if (items.length === 0) return [0, 0];
  let lo = Infinity;
  let hi = -Infinity;
  for (const it of items) {
    const r = pick(it);
    lo = Math.min(lo, r[0]);
    hi = Math.max(hi, r[1]);
  }
  return [lo, hi];
}
