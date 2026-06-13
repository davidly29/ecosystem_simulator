import type { Frame } from '@/render/frame';
import { VW, VH, pickHit } from '@/render/frame';
import { rgba } from '@ecotank/shared';
import { smoothstep } from '@ecotank/shared';

/** Layer 7 — hover highlight, labels, and seasonal vignette (§5). */
export function drawOverlay(frame: Frame): void {
  const { ctx, snapshot } = frame;

  // Seasonal vignette: winter 8% cool blue, autumn 5% warm amber (lerped).
  const blend = smoothstep(snapshot.seasonBlend);
  applyVignette(ctx, snapshot.season, 1 - blend);
  // Blend toward the next season's tint as we cross the boundary.
  const order = ['spring', 'summer', 'autumn', 'winter'] as const;
  const next = order[(order.indexOf(snapshot.season) + 1) % 4]!;
  applyVignette(ctx, next, blend);

  // Hover highlight + label.
  if (frame.mouse) {
    const hit = pickHit(frame.hits, frame.mouse.x, frame.mouse.y);
    if (hit) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, hit.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, hit.r + 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(46,95,116,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Label chip above the target.
      const label = hit.label;
      ctx.font = '600 22px Inter, system-ui, sans-serif';
      const w = ctx.measureText(label).width + 24;
      const lx = Math.max(8, Math.min(VW - w - 8, hit.x - w / 2));
      const ly = Math.max(8, hit.y - hit.r - 40);
      ctx.fillStyle = 'rgba(43,58,51,0.92)';
      roundRect(ctx, lx, ly, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#f4f1e8';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx + 12, ly + 16);
      ctx.restore();
    }
  }
}

function applyVignette(ctx: CanvasRenderingContext2D, season: string, strength: number): void {
  if (strength <= 0) return;
  let colour: string | null = null;
  let alpha = 0;
  if (season === 'winter') {
    colour = '#9ec3e0';
    alpha = 0.08;
  } else if (season === 'autumn') {
    colour = '#e0a44a';
    alpha = 0.05;
  }
  if (!colour) return;
  ctx.save();
  ctx.fillStyle = rgba(colour, alpha * strength);
  ctx.fillRect(0, 0, VW, VH);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
