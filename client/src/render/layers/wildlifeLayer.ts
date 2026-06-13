import type { CreatureInstance, Frame, Scene } from '@/render/frame';
import { zoneBand, bedYAt } from '@/render/frame';
import { getWildlife } from '@ecotank/shared';
import { drawSprite } from '@/render/sprites/index';
import { mulberry32 } from '@ecotank/shared';

/** Layer 5 — moving wildlife sprites with cheap steering (§5). */

const RENDER_CAP = 40; // max individuals drawn per species
const rnd = mulberry32(0xc0ffee);

// Group wander centres for shoaling species (re-rolled on a timer).
const groupCentres = new Map<string, { x: number; y: number; timer: number }>();

export function drawWildlife(frame: Frame): void {
  const { ctx, snapshot, scene, t, dt } = frame;
  const liveIds = new Set<string>();

  for (const entry of snapshot.wildlife) {
    if (entry.activity === 'absent') continue;
    liveIds.add(entry.wildlifeId);
    const w = getWildlife(entry.wildlifeId);
    const drawn = Math.min(entry.count, RENDER_CAP);
    const shoaling = w.minGroupSize >= 6;

    let arr = frame.instances.get(entry.wildlifeId);
    if (!arr || arr.length !== drawn) {
      arr = reconcile(arr, drawn, scene, w.swimZone);
      frame.instances.set(entry.wildlifeId, arr);
    }

    // Shoaling group centre.
    if (shoaling) {
      let gc = groupCentres.get(entry.wildlifeId);
      if (!gc || gc.timer <= 0) {
        const band = zoneBand(scene, w.swimZone, midX(scene));
        gc = {
          x: scene.leftWall + rnd() * (scene.rightWall - scene.leftWall),
          y: band[0] + rnd() * (band[1] - band[0]),
          timer: 4 + rnd() * 5,
        };
        groupCentres.set(entry.wildlifeId, gc);
      } else {
        gc.timer -= dt;
      }
    }

    const speedMax = 26 + w.sprite.sizeU * 1.1;
    const dormant = entry.activity === 'dormant';
    const breeding = entry.activity === 'breeding';

    for (let i = 0; i < arr.length; i++) {
      const inst = arr[i]!;
      steer(inst, w, scene, dt, speedMax, shoaling ? groupCentres.get(entry.wildlifeId)! : null, dormant);

      // Draw
      const alpha = dormant ? 0.8 : 1;
      const scale = w.sprite.sizeU; // already virtual units
      ctx.save();
      ctx.translate(inst.x, inst.y);
      const facing = inst.facing;
      drawSprite(ctx, w.sprite, t + inst.phase, { facing, alpha });
      ctx.restore();

      // Breeding spawn-dot clusters in the shallows.
      if (breeding && i % 3 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#f2efe0';
        for (let d = 0; d < 4; d++) {
          ctx.beginPath();
          ctx.arc(inst.x + (rnd() - 0.5) * 18, inst.y + 14 + d * 3, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      frame.hits.push({
        kind: 'wildlife',
        id: w.id,
        x: inst.x,
        y: inst.y,
        r: Math.max(22, scale * 0.55),
        label: w.name,
        detail: activityLabel(entry.activity, entry.count),
      });
      void scale;
    }
  }

  // Drop instances for species no longer present.
  for (const id of [...frame.instances.keys()]) {
    if (!liveIds.has(id)) frame.instances.delete(id);
  }
}

function reconcile(
  existing: CreatureInstance[] | undefined,
  count: number,
  scene: Scene,
  zone: ReturnType<typeof getWildlife>['swimZone'],
): CreatureInstance[] {
  const arr = existing ? existing.slice(0, count) : [];
  while (arr.length < count) {
    const x = scene.leftWall + rnd() * (scene.rightWall - scene.leftWall);
    const band = zoneBand(scene, zone, x);
    const y = band[0] + rnd() * (band[1] - band[0]);
    arr.push({
      x,
      y,
      vx: (rnd() - 0.5) * 10,
      vy: 0,
      phase: rnd() * Math.PI * 2,
      facing: rnd() > 0.5 ? 1 : -1,
      facingTimer: 0,
      wanderTimer: 0,
      tx: x,
      ty: y,
      groupId: 0,
    });
  }
  return arr;
}

function steer(
  inst: CreatureInstance,
  w: ReturnType<typeof getWildlife>,
  scene: Scene,
  dt: number,
  speedMax: number,
  group: { x: number; y: number } | null,
  dormant: boolean,
): void {
  inst.wanderTimer -= dt;
  if (inst.wanderTimer <= 0 || group) {
    const band = zoneBand(scene, w.swimZone, inst.x);
    if (dormant) {
      // Rest near the substrate.
      inst.tx = inst.x + (rnd() - 0.5) * 30;
      inst.ty = bedYAt(scene, inst.x) - 16;
    } else if (group) {
      inst.tx = group.x + (rnd() - 0.5) * 140;
      inst.ty = group.y + (rnd() - 0.5) * 70;
    } else {
      inst.tx = scene.leftWall + rnd() * (scene.rightWall - scene.leftWall);
      inst.ty = band[0] + rnd() * (band[1] - band[0]);
    }
    inst.wanderTimer = 4 + rnd() * 5;
  }

  const f = dt * 60;
  const k = 0.0015 * f * (dormant ? 0.1 : 1);
  inst.vx += (inst.tx - inst.x) * k;
  inst.vy += (inst.ty - inst.y) * k;
  const damp = Math.pow(0.98, f);
  inst.vx *= damp;
  inst.vy *= damp;

  // Clamp speed.
  const sp = Math.hypot(inst.vx, inst.vy);
  const cap = dormant ? speedMax * 0.1 : speedMax;
  if (sp > cap) {
    inst.vx = (inst.vx / sp) * cap;
    inst.vy = (inst.vy / sp) * cap;
  }

  inst.x += inst.vx * dt;
  inst.y += inst.vy * dt;

  // Keep within bounds.
  inst.x = Math.max(scene.leftWall + 10, Math.min(scene.rightWall - 10, inst.x));
  const band = zoneBand(scene, w.swimZone, inst.x);
  inst.y = Math.max(band[0] - 20, Math.min(band[1] + 20, inst.y));

  // Facing with hysteresis (flip after >0.5s of consistent reversed vx).
  const wantFacing: 1 | -1 = inst.vx >= 0 ? 1 : -1;
  if (wantFacing !== inst.facing) {
    inst.facingTimer += dt;
    if (inst.facingTimer > 0.5) {
      inst.facing = wantFacing;
      inst.facingTimer = 0;
    }
  } else {
    inst.facingTimer = 0;
  }
}

function midX(scene: Scene): number {
  return (scene.leftWall + scene.rightWall) / 2;
}

function activityLabel(activity: string, count: number): string {
  const c = count > 40 ? `×${count} (40 shown)` : `×${count}`;
  if (activity === 'breeding') return `${c} · breeding`;
  if (activity === 'dormant') return `${c} · dormant`;
  return c;
}
