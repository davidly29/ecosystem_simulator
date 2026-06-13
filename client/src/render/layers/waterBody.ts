import type { Frame } from '@/render/frame';
import { VW } from '@/render/frame';
import { lerpColor } from '@ecotank/shared';

/** Layer 2 — water gradient + glass/banks (§5). */
export function drawWaterBody(frame: Frame): void {
  const { ctx, snapshot, scene } = frame;
  const tint = snapshot.waterTintHex;
  const light = lerpColor(tint, '#ffffff', 0.42);

  const top = scene.surfaceY;
  const bottom = scene.bottomY + 60;

  ctx.save();
  // Clip water to the body shape.
  ctx.beginPath();
  if (scene.environment === 'tank') {
    ctx.rect(scene.leftWall, top, scene.rightWall - scene.leftWall, bottom - top);
  } else {
    ctx.moveTo(scene.leftWall, top);
    ctx.lineTo(scene.rightWall, top);
    ctx.lineTo(scene.rightWall, scene.substrateTopRight);
    ctx.quadraticCurveTo(scene.shelfX, scene.shelfY, scene.shelfX - 120, scene.bottomY);
    ctx.lineTo(scene.leftWall, scene.bottomY);
    ctx.closePath();
  }
  ctx.clip();

  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, light);
  g.addColorStop(0.25, tint);
  g.addColorStop(1, lerpColor(tint, '#0c1c26', 0.45));
  ctx.fillStyle = g;
  ctx.fillRect(0, top, VW, bottom - top);

  // 6% white light-scatter band just under the surface.
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(scene.leftWall, top, scene.rightWall - scene.leftWall, 70);
  ctx.restore();

  if (scene.environment === 'tank') {
    // Glass edges with specular highlight.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(scene.leftWall, scene.surfaceY - 30, scene.rightWall - scene.leftWall, scene.bottomY + 60 - (scene.surfaceY - 30));
    ctx.beginPath();
    ctx.moveTo(scene.leftWall + 10, scene.surfaceY);
    ctx.lineTo(scene.leftWall + 10, scene.bottomY);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 6;
    ctx.stroke();
  } else {
    // Earthen banks framing the water.
    ctx.fillStyle = '#5C4427';
    ctx.beginPath();
    ctx.moveTo(scene.rightWall, scene.surfaceY);
    ctx.lineTo(scene.rightWall, scene.substrateTopRight + 30);
    ctx.quadraticCurveTo(scene.shelfX + 40, scene.shelfY + 10, scene.rightWall - 6, scene.surfaceY);
    ctx.closePath();
    ctx.fill();
  }
}
