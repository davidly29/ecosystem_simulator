import type { RenderSnapshot, SwimZone } from '@ecotank/shared';

/** Fixed virtual coordinate space (§5). All layout maths uses these units. */
export const VW = 1600;
export const VH = 700;

export interface Scene {
  environment: 'pond' | 'tank';
  surfaceY: number;       // water line (virtual y)
  bottomY: number;        // deepest substrate top
  leftWall: number;
  rightWall: number;
  shelfX: number;         // pond: x where the shallow shelf begins (right side)
  shelfY: number;         // pond: shelf water depth
  substrateTopLeft: number;
  substrateTopRight: number;
}

/** A live creature instance held in renderer-local state (never in the store). */
export interface CreatureInstance {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  facing: 1 | -1;
  facingTimer: number;
  wanderTimer: number;
  tx: number; // wander target
  ty: number;
  groupId: number;
}

/** Coarse hit target for hover/inspect (virtual units). */
export interface HitTarget {
  kind: 'wildlife' | 'plant';
  id: string;
  x: number;
  y: number;
  r: number;
  label: string;
  detail: string;
}

export interface Frame {
  ctx: CanvasRenderingContext2D;
  snapshot: RenderSnapshot;
  scene: Scene;
  t: number;                       // ambient seconds (accumulated)
  dt: number;                      // seconds since last frame
  instances: Map<string, CreatureInstance[]>;
  hits: HitTarget[];               // populated each frame for hit-testing
  mouse: { x: number; y: number } | null; // virtual-space cursor, or null
}

/** Nearest hit to a virtual-space point, within its radius. */
export function pickHit(hits: HitTarget[], x: number, y: number): HitTarget | null {
  let best: HitTarget | null = null;
  let bestD = Infinity;
  for (const h of hits) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d <= h.r && d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

export function buildScene(environment: 'pond' | 'tank'): Scene {
  if (environment === 'tank') {
    return {
      environment,
      surfaceY: 120,
      bottomY: 560,
      leftWall: 80,
      rightWall: VW - 80,
      shelfX: VW,
      shelfY: 560,
      substrateTopLeft: 560,
      substrateTopRight: 560,
    };
  }
  // Pond: deep left, shallow shelf right.
  return {
    environment,
    surfaceY: 230,
    bottomY: 620,
    leftWall: 40,
    rightWall: VW - 40,
    shelfX: 1080,
    shelfY: 480,
    substrateTopLeft: 620,
    substrateTopRight: 470,
  };
}

/** Substrate top y at a given virtual x (the bed curve). */
export function bedYAt(scene: Scene, x: number): number {
  if (scene.environment === 'tank') return scene.substrateTopLeft;
  // Smooth curve: deep on the left, rising to the shelf on the right.
  const f = clamp01((x - scene.leftWall) / (scene.rightWall - scene.leftWall));
  // ease toward shelf in the right third
  const eased = f < 0.6 ? (f / 0.6) * 0.35 : 0.35 + ((f - 0.6) / 0.4) * 0.65;
  return scene.substrateTopLeft + (scene.substrateTopRight - scene.substrateTopLeft) * eased;
}

/** Vertical band [yMin, yMax] for a swim zone at a given x. */
export function zoneBand(scene: Scene, zone: SwimZone, x: number): [number, number] {
  const bed = bedYAt(scene, x);
  const surface = scene.surfaceY;
  switch (zone) {
    case 'surface':
      return [surface + 10, surface + 60];
    case 'bottom':
      return [bed - 60, bed - 12];
    case 'edge':
      // pond margins / shallow shelf
      return [scene.shelfY - 40, scene.shelfY + 10];
    case 'mid':
    default: {
      const top = surface + 40;
      const span = bed - top;
      return [top + span * 0.25, top + span * 0.75];
    }
  }
}

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
