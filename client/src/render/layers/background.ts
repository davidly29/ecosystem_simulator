import type { Frame } from '@/render/frame';
import { VW, VH } from '@/render/frame';
import type { Season } from '@ecotank/shared';

/** Layer 1 — sky/room. Static per (environment, season); cached offscreen (§5). */
let cache: HTMLCanvasElement | null = null;
let cacheKey = '';

const SKY: Record<Season, [string, string]> = {
  spring: ['#AFD4E2', '#E8F0E0'],
  summer: ['#8FC4DC', '#DCEEDE'],
  autumn: ['#C6C2A8', '#E8DCC0'],
  winter: ['#AEC0CC', '#D8E0E2'],
};

export function drawBackground(frame: Frame): void {
  const { ctx, snapshot, scene } = frame;
  const key = `${snapshot.environment}|${snapshot.season}`;
  if (key !== cacheKey || !cache) {
    cache = renderCache(snapshot.environment, snapshot.season, scene.surfaceY);
    cacheKey = key;
  }
  ctx.drawImage(cache, 0, 0, VW, VH);
}

function renderCache(environment: 'pond' | 'tank', season: Season, surfaceY: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = VH;
  const ctx = c.getContext('2d')!;

  if (environment === 'tank') {
    // Room wall gradient.
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#E9E2D2');
    g.addColorStop(1, '#D8CDB6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
    // Soft wall vignette.
    const r = ctx.createRadialGradient(VW / 2, VH * 0.35, 200, VW / 2, VH * 0.5, VW * 0.7);
    r.addColorStop(0, 'rgba(255,255,255,0.25)');
    r.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, VW, VH);
    // Cabinet wood below the tank.
    const woodTop = 620;
    const w = ctx.createLinearGradient(0, woodTop, 0, VH);
    w.addColorStop(0, '#8B6F47');
    w.addColorStop(1, '#6E5333');
    ctx.fillStyle = w;
    ctx.fillRect(0, woodTop, VW, VH - woodTop);
    return c;
  }

  // Pond: sky + sun + far bank.
  const [skyTop, skyBottom] = SKY[season];
  const g = ctx.createLinearGradient(0, 0, 0, surfaceY);
  g.addColorStop(0, skyTop);
  g.addColorStop(1, skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, surfaceY + 4);

  // Sun / low winter sun.
  const sunY = season === 'winter' ? 120 : 80;
  const sun = ctx.createRadialGradient(1320, sunY, 8, 1320, sunY, 90);
  sun.addColorStop(0, season === 'autumn' ? '#F6E2A0' : '#FBF3C8');
  sun.addColorStop(1, 'rgba(251,243,200,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(1320, sunY, 90, 0, Math.PI * 2);
  ctx.fill();

  // Grassy banks sloping into the water.
  const bankColour =
    season === 'winter' ? '#A7B49C' : season === 'autumn' ? '#9FA567' : '#6F9E62';
  ctx.fillStyle = bankColour;
  ctx.beginPath();
  ctx.moveTo(0, surfaceY - 30);
  ctx.quadraticCurveTo(VW * 0.25, surfaceY - 70, VW * 0.5, surfaceY - 36);
  ctx.quadraticCurveTo(VW * 0.75, surfaceY - 4, VW, surfaceY - 40);
  ctx.lineTo(VW, surfaceY + 6);
  ctx.lineTo(0, surfaceY + 6);
  ctx.closePath();
  ctx.fill();

  // Darker earth band right under the grass.
  ctx.fillStyle = '#6E5736';
  ctx.fillRect(0, surfaceY - 4, VW, 10);

  return c;
}
