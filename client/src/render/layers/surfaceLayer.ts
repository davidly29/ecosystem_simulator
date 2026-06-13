import type { Frame } from '@/render/frame';
import { lerpColor } from '@ecotank/shared';

/** Layer 6 — the rippling water line (two summed sines) (§5). */
export function drawSurface(frame: Frame): void {
  const { ctx, snapshot, scene, t } = frame;
  const N = 40;
  const x0 = scene.leftWall;
  const x1 = scene.rightWall;

  const rippleY = (x: number): number =>
    scene.surfaceY + 3 * Math.sin(x * 0.013 + t * 1.7) + 1.5 * Math.sin(x * 0.031 - t * 2.3);

  // Translucent surface band.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, rippleY(x0));
  for (let i = 1; i <= N; i++) {
    const x = x0 + ((x1 - x0) * i) / N;
    ctx.lineTo(x, rippleY(x));
  }
  ctx.lineTo(x1, scene.surfaceY - 14);
  ctx.lineTo(x0, scene.surfaceY - 14);
  ctx.closePath();
  ctx.fillStyle = lerpColor(snapshot.waterTintHex, '#ffffff', 0.55);
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.restore();

  // Bright specular ripple line.
  ctx.beginPath();
  ctx.moveTo(x0, rippleY(x0));
  for (let i = 1; i <= N; i++) {
    const x = x0 + ((x1 - x0) * i) / N;
    ctx.lineTo(x, rippleY(x));
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}
