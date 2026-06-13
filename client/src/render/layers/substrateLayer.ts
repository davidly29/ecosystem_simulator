import type { Frame, Scene } from '@/render/frame';
import { VW, VH, bedYAt } from '@/render/frame';
import { getSubstrate } from '@ecotank/shared';
import { mulberry32 } from '@ecotank/shared';
import { lerpColor } from '@ecotank/shared';

/** Layer 3 — speckled bed, cached offscreen, invalidated on substrate change (§5). */
let cache: HTMLCanvasElement | null = null;
let cacheKey = '';

export function drawSubstrate(frame: Frame): void {
  const { ctx, snapshot, scene } = frame;
  const key = `${snapshot.environment}|${snapshot.substrateId ?? 'none'}`;
  if (key !== cacheKey || !cache) {
    cache = renderCache(scene, snapshot.substrateId);
    cacheKey = key;
  }
  ctx.drawImage(cache, 0, 0, VW, VH);
}

function bedPath(ctx: CanvasRenderingContext2D, scene: Scene): void {
  ctx.beginPath();
  if (scene.environment === 'tank') {
    ctx.moveTo(scene.leftWall, scene.substrateTopLeft);
    ctx.lineTo(scene.rightWall, scene.substrateTopLeft);
    ctx.lineTo(scene.rightWall, scene.bottomY + 60);
    ctx.lineTo(scene.leftWall, scene.bottomY + 60);
    ctx.closePath();
    return;
  }
  ctx.moveTo(scene.leftWall, scene.bottomY);
  for (let x = scene.leftWall; x <= scene.rightWall; x += 20) {
    ctx.lineTo(x, bedYAt(scene, x));
  }
  ctx.lineTo(scene.rightWall, bedYAt(scene, scene.rightWall));
  ctx.lineTo(scene.rightWall, VH);
  ctx.lineTo(scene.leftWall, VH);
  ctx.closePath();
}

function renderCache(scene: Scene, substrateId: string | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = VH;
  const ctx = c.getContext('2d')!;

  const sub = substrateId ? getSubstrate(substrateId) : null;
  const colour = sub ? sub.colour : '#5a5346';
  const seed = sub ? sub.textureSeed : 999;

  ctx.save();
  bedPath(ctx, scene);
  ctx.clip();

  // Base fill with a subtle vertical shade.
  const g = ctx.createLinearGradient(0, scene.surfaceY, 0, VH);
  g.addColorStop(0, lerpColor(colour, '#ffffff', 0.12));
  g.addColorStop(1, lerpColor(colour, '#000000', 0.25));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);

  // 300 deterministic speckles.
  const rnd = mulberry32(seed);
  for (let i = 0; i < 300; i++) {
    const x = scene.leftWall + rnd() * (scene.rightWall - scene.leftWall);
    const yTop = scene.environment === 'tank' ? scene.substrateTopLeft : bedYAt(scene, x);
    const y = yTop + rnd() * (VH - yTop);
    const r = 1.5 + rnd() * 3.5;
    const shade = rnd() > 0.5 ? lerpColor(colour, '#ffffff', 0.25) : lerpColor(colour, '#000000', 0.3);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return c;
}
