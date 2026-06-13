import type { Frame, Scene } from '@/render/frame';
import { bedYAt } from '@/render/frame';
import { getPlant, getFeature } from '@ecotank/shared';
import { drawSprite } from '@/render/sprites/index';
import { lerpColor } from '@ecotank/shared';

/** Layer 4 — habitat features (behind) + procedural plants with sway (§5). */
export function drawPlants(frame: Frame): void {
  const { ctx, snapshot, scene, t } = frame;

  // Features first (scene props resting on/over the bed).
  drawFeatures(frame);

  for (const inst of snapshot.plants) {
    const plant = getPlant(inst.plantId);
    const vx = scene.leftWall + inst.x * (scene.rightWall - scene.leftWall);
    const baseY = plantBaseY(scene, plant.zone, vx);

    // Seasonal recolour: lerp current→next palette by seasonBlend.
    const palette = plant.seasonalPalette;
    const nextSeasonHex = seasonNextHex(snapshot.season, palette);
    const bodyHex = lerpColor(palette[snapshot.season], nextSeasonHex, snapshot.seasonBlend);
    const spec = { ...plant.sprite, bodyHex };

    ctx.save();
    ctx.translate(vx, baseY);
    drawSprite(ctx, spec, t + inst.x * 3, { growth: inst.growth01 });
    ctx.restore();

    // Hit target (coarse bounding circle).
    const h = plant.sprite.sizeU * inst.growth01;
    frame.hits.push({
      kind: 'plant',
      id: plant.id,
      x: vx,
      y: plant.zone === 'floating' ? baseY : baseY - h * 0.5,
      r: Math.max(28, h * 0.5),
      label: plant.name,
      detail: `${Math.round(inst.growth01 * 100)}% grown${plant.oxygenationScore >= 2 ? ', oxygenating' : ''}`,
    });
  }
}

function plantBaseY(scene: Scene, zone: string, x: number): number {
  if (zone === 'floating') return scene.surfaceY + 4;
  if (zone === 'marginal' || zone === 'bog') {
    return scene.environment === 'pond' ? Math.min(bedYAt(scene, x), scene.shelfY + 6) : bedYAt(scene, x);
  }
  return bedYAt(scene, x);
}

function seasonNextHex(season: string, palette: Record<string, string>): string {
  const order = ['spring', 'summer', 'autumn', 'winter'];
  const next = order[(order.indexOf(season) + 1) % 4]!;
  return palette[next]!;
}

function drawFeatures(frame: Frame): void {
  const { ctx, snapshot, scene, t } = frame;
  const ids = snapshot.featureIds;
  ids.forEach((id, idx) => {
    const feature = getFeature(id);
    const placement = featurePlacement(scene, id, idx, ids.length);
    ctx.save();
    ctx.translate(placement.x, placement.y);
    drawSprite(ctx, feature.sprite, t, {});
    ctx.restore();
  });
}

function featurePlacement(
  scene: Scene,
  id: string,
  idx: number,
  total: number,
): { x: number; y: number } {
  const span = scene.rightWall - scene.leftWall;
  if (id === 'pond-netting') {
    return { x: scene.leftWall + span / 2, y: scene.surfaceY - 28 };
  }
  if (id === 'shallow-shelf') {
    return { x: scene.shelfX + 120, y: scene.shelfY + 8 };
  }
  if (id === 'floating-platform') {
    return { x: scene.leftWall + span * 0.32, y: scene.surfaceY + 6 };
  }
  if (id === 'basking-log') {
    return { x: scene.shelfX - 60, y: scene.shelfY };
  }
  // Bed props spread across the floor.
  const f = total > 1 ? idx / (total - 1) : 0.5;
  const x = scene.leftWall + span * (0.2 + f * 0.5);
  return { x, y: bedYAt(scene, x) };
}
