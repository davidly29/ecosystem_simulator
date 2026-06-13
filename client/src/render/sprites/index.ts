import type { SpriteSpec } from '@ecotank/shared';
import { osc, lerpColor } from '@ecotank/shared';

/**
 * Procedural sprite routines (§5). Every fish/plant/creature is drawn with
 * Path2D, gradients and beziers — no bitmap assets. Each routine draws in a
 * local coordinate space; the caller sets translate / scale / flip.
 *
 * Conventions:
 *   creatures — centred at (0,0), facing +x.
 *   plants    — rooted at (0,0), growing toward −y (up).
 */

const darken = (hex: string, amt: number) => lerpColor(hex, '#1a1a1a', amt);
const lighten = (hex: string, amt: number) => lerpColor(hex, '#ffffff', amt);

export interface DrawOpts {
  facing?: 1 | -1;
  alpha?: number;
  growth?: number; // 0–1, for plants
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  spec: SpriteSpec,
  t: number,
  opts: DrawOpts = {},
): void {
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  switch (spec.kind) {
    case 'fish':
      drawFish(ctx, spec, t, opts.facing ?? 1);
      break;
    case 'shrimp':
      drawShrimp(ctx, spec, t);
      break;
    case 'snail':
      drawSnail(ctx, spec, t);
      break;
    case 'frog':
      drawFrog(ctx, spec, t);
      break;
    case 'newt':
      drawNewt(ctx, spec, t, opts.facing ?? 1);
      break;
    case 'larva':
      drawLarva(ctx, spec, t);
      break;
    case 'duck':
      drawDuck(ctx, spec, t, opts.facing ?? 1);
      break;
    case 'plantStalks':
      drawPlantStalks(ctx, spec, t, opts.growth ?? 1);
      break;
    case 'plantRosette':
      drawPlantRosette(ctx, spec, t, opts.growth ?? 1);
      break;
    case 'plantFloating':
      drawPlantFloating(ctx, spec, t, opts.growth ?? 1);
      break;
    case 'plantCarpet':
      drawPlantCarpet(ctx, spec, t, opts.growth ?? 1);
      break;
    case 'feature':
      drawFeature(ctx, spec, t);
      break;
  }
  ctx.restore();
}

// ───────────────────────── Fish ─────────────────────────

function drawFish(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, facing: 1 | -1) {
  const L = spec.sizeU;
  const H = L * 0.42 * (spec.params.fancy ? 1.25 : 1);
  ctx.save();
  ctx.scale(facing, 1);

  const beat = osc(t, 3, spec.sizeU) * L * 0.14;
  const tailFork = spec.params.tailFork ?? 0.4;

  // Tail
  ctx.beginPath();
  ctx.moveTo(-0.34 * L, 0);
  ctx.lineTo(-0.52 * L, -H * 0.42 + beat);
  ctx.lineTo(-0.44 * L, beat * 0.4);
  ctx.lineTo(-0.52 * L, H * 0.42 + beat);
  ctx.closePath();
  ctx.fillStyle = lerpColor(spec.bodyHex, spec.accentHex, 0.3 + tailFork * 0.3);
  ctx.fill();

  // Body
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, lighten(spec.bodyHex, 0.22));
  grad.addColorStop(0.5, spec.bodyHex);
  grad.addColorStop(1, darken(spec.bodyHex, 0.25));
  ctx.beginPath();
  ctx.moveTo(0.46 * L, 0);
  ctx.quadraticCurveTo(0.1 * L, -H * 0.62, -0.34 * L, 0);
  ctx.quadraticCurveTo(0.1 * L, H * 0.62, 0.46 * L, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Dorsal fin
  const finSize = spec.params.finSize ?? 0.9;
  ctx.beginPath();
  ctx.moveTo(0.12 * L, -H * 0.5);
  ctx.quadraticCurveTo(-0.02 * L, -H * (0.5 + 0.45 * finSize), -0.2 * L, -H * 0.35);
  ctx.closePath();
  ctx.fillStyle = lerpColor(spec.accentHex, spec.bodyHex, 0.4);
  ctx.globalAlpha *= 0.85;
  ctx.fill();
  ctx.globalAlpha /= 0.85;

  // Pectoral fin
  ctx.beginPath();
  ctx.moveTo(0.16 * L, H * 0.1);
  ctx.quadraticCurveTo(0.04 * L, H * (0.3 + 0.4 * finSize), 0.22 * L, H * 0.36);
  ctx.closePath();
  ctx.fillStyle = lerpColor(spec.accentHex, '#ffffff', 0.2);
  ctx.globalAlpha *= 0.7;
  ctx.fill();
  ctx.globalAlpha /= 0.7;

  // Accent stripe
  if (spec.params.stripe) {
    ctx.beginPath();
    ctx.moveTo(0.4 * L, -H * 0.08);
    ctx.quadraticCurveTo(0.0, -H * 0.16, -0.3 * L, -H * 0.02);
    ctx.lineWidth = H * 0.16;
    ctx.strokeStyle = spec.accentHex;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Barbels (catfish)
  if (spec.params.barbels) {
    ctx.beginPath();
    ctx.moveTo(0.44 * L, H * 0.05);
    ctx.quadraticCurveTo(0.5 * L, H * 0.2, 0.4 * L, H * 0.28);
    ctx.lineWidth = H * 0.05;
    ctx.strokeStyle = darken(spec.bodyHex, 0.3);
    ctx.stroke();
  }

  // Eye
  ctx.beginPath();
  ctx.arc(0.34 * L, -H * 0.08, Math.max(1.2, H * 0.1), 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0.35 * L, -H * 0.08, Math.max(0.7, H * 0.05), 0, Math.PI * 2);
  ctx.fillStyle = '#13202a';
  ctx.fill();

  ctx.restore();
}

// ───────────────────────── Shrimp ─────────────────────────

function drawShrimp(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number) {
  const L = spec.sizeU;
  const flex = osc(t, 1.5, spec.sizeU) * 0.12;
  ctx.save();
  ctx.rotate(flex);

  // Curved body
  ctx.beginPath();
  ctx.moveTo(0.5 * L, -0.04 * L);
  ctx.quadraticCurveTo(0.1 * L, -0.34 * L, -0.4 * L, -0.16 * L);
  ctx.quadraticCurveTo(-0.1 * L, -0.04 * L, 0.5 * L, 0.06 * L);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -0.3 * L, 0, 0.1 * L);
  grad.addColorStop(0, lighten(spec.bodyHex, 0.2));
  grad.addColorStop(1, darken(spec.bodyHex, 0.2));
  ctx.fillStyle = grad;
  ctx.fill();

  // Banding
  ctx.strokeStyle = spec.accentHex;
  ctx.lineWidth = L * 0.04;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const x = 0.2 * L - i * 0.18 * L;
    ctx.moveTo(x, -0.22 * L);
    ctx.lineTo(x - 0.03 * L, -0.02 * L);
    ctx.stroke();
  }

  // Legs
  ctx.strokeStyle = darken(spec.bodyHex, 0.3);
  ctx.lineWidth = L * 0.02;
  const legs = spec.params.legs ?? 6;
  for (let i = 0; i < legs; i++) {
    const x = (0.3 - (i / legs) * 0.6) * L;
    ctx.beginPath();
    ctx.moveTo(x, 0.02 * L);
    ctx.lineTo(x - 0.03 * L, 0.16 * L);
    ctx.stroke();
  }

  // Antenna
  if (spec.params.antenna) {
    ctx.beginPath();
    ctx.moveTo(0.5 * L, -0.02 * L);
    ctx.quadraticCurveTo(0.8 * L, -0.1 * L, 0.95 * L, 0.05 * L);
    ctx.lineWidth = L * 0.015;
    ctx.strokeStyle = darken(spec.bodyHex, 0.2);
    ctx.stroke();
  }

  // Eye
  ctx.beginPath();
  ctx.arc(0.44 * L, -0.06 * L, L * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = '#13202a';
  ctx.fill();
  ctx.restore();
}

// ───────────────────────── Snail ─────────────────────────

function drawSnail(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number) {
  const L = spec.sizeU;
  const r = L * 0.42;
  const bob = osc(t, 0.6, spec.sizeU) * L * 0.02;
  ctx.save();
  ctx.translate(0, bob);

  // Foot
  ctx.beginPath();
  ctx.ellipse(0, r * 0.55, r * 1.2, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = lighten(spec.accentHex, 0.45);
  ctx.fill();

  // Head/eye-stalks
  ctx.strokeStyle = lighten(spec.accentHex, 0.4);
  ctx.lineWidth = L * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.9, r * 0.5);
  ctx.lineTo(r * 1.25, r * 0.1);
  ctx.moveTo(r * 0.9, r * 0.5);
  ctx.lineTo(r * 1.35, r * 0.3);
  ctx.stroke();

  // Spiral shell
  const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
  grad.addColorStop(0, lighten(spec.bodyHex, 0.25));
  grad.addColorStop(1, darken(spec.bodyHex, 0.2));
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  const whorls = spec.params.whorls ?? 3;
  ctx.strokeStyle = darken(spec.accentHex, 0.1);
  ctx.lineWidth = L * 0.03;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 2 * whorls; a += 0.2) {
    const rr = r * (1 - a / (Math.PI * 2 * whorls)) * 0.95;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

// ───────────────────────── Frog ─────────────────────────

function drawFrog(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number) {
  const L = spec.sizeU;
  const breathe = 1 + osc(t, 0.8, 0) * 0.04;
  ctx.save();
  ctx.scale(1, breathe);

  // Hind legs
  ctx.fillStyle = darken(spec.bodyHex, 0.12);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * L * 0.34, L * 0.18, L * 0.18, L * 0.32, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body
  const grad = ctx.createLinearGradient(0, -L * 0.3, 0, L * 0.3);
  grad.addColorStop(0, lighten(spec.bodyHex, 0.18));
  grad.addColorStop(1, darken(spec.bodyHex, 0.18));
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.4, L * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Back markings
  ctx.fillStyle = spec.accentHex;
  ctx.globalAlpha *= 0.5;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * L * 0.12, -L * 0.02, L * 0.06, L * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha /= 0.5;

  // Eyes (bulging, forward)
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * L * 0.18, -L * 0.3, L * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = lighten(spec.bodyHex, 0.1);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * L * 0.18, -L * 0.3, L * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = '#14110a';
    ctx.fill();
  }
  ctx.restore();
}

// ───────────────────────── Newt ─────────────────────────

function drawNewt(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, facing: 1 | -1) {
  const L = spec.sizeU;
  ctx.save();
  ctx.scale(facing, 1);
  const wig = osc(t, 1.2, 0);

  // Body + tail as a tapering wavy spine
  ctx.beginPath();
  ctx.moveTo(0.5 * L, 0);
  const segs = 10;
  for (let i = 1; i <= segs; i++) {
    const f = i / segs;
    const x = (0.5 - f) * L;
    const y = Math.sin(f * Math.PI * 2 + wig) * L * 0.06 * f;
    ctx.lineTo(x, y);
  }
  ctx.lineWidth = L * 0.16;
  ctx.lineCap = 'round';
  ctx.strokeStyle = spec.bodyHex;
  ctx.stroke();

  // Belly accent
  ctx.beginPath();
  ctx.moveTo(0.4 * L, L * 0.05);
  ctx.lineTo(-0.1 * L, L * 0.05);
  ctx.lineWidth = L * 0.05;
  ctx.strokeStyle = spec.accentHex;
  ctx.stroke();

  // Crest
  if (spec.params.crest) {
    ctx.beginPath();
    ctx.moveTo(0.3 * L, -L * 0.08);
    for (let i = 0; i <= 6; i++) {
      const x = (0.3 - (i / 6) * 0.5) * L;
      ctx.lineTo(x, -L * 0.08 - (i % 2 === 0 ? L * 0.06 : L * 0.02));
    }
    ctx.lineWidth = L * 0.015;
    ctx.strokeStyle = darken(spec.accentHex, 0.1);
    ctx.stroke();
  }

  // Legs
  ctx.strokeStyle = darken(spec.bodyHex, 0.2);
  ctx.lineWidth = L * 0.03;
  for (const x of [0.32 * L, -0.05 * L]) {
    ctx.beginPath();
    ctx.moveTo(x, L * 0.05);
    ctx.lineTo(x - 0.05 * L, L * 0.18);
    ctx.stroke();
  }

  // Eye
  ctx.beginPath();
  ctx.arc(0.42 * L, -L * 0.03, L * 0.04, 0, Math.PI * 2);
  ctx.fillStyle = '#14110a';
  ctx.fill();
  ctx.restore();
}

// ───────────────────────── Larva / micro inverts ─────────────────────────

function drawLarva(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number) {
  const L = spec.sizeU;
  const wig = osc(t, 2, spec.sizeU);
  if (spec.params.planktonic) {
    // Daphnia-like round drifter
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.5, L * 0.62, wig * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = lerpColor(spec.bodyHex, '#ffffff', 0.3);
    ctx.globalAlpha *= 0.7;
    ctx.fill();
    ctx.globalAlpha /= 0.7;
    ctx.beginPath();
    ctx.arc(0, -L * 0.1, L * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1c1c';
    ctx.fill();
    return;
  }
  // Segmented body
  const segs = spec.params.segments ?? 4;
  const grad = ctx.createLinearGradient(-0.5 * L, 0, 0.5 * L, 0);
  grad.addColorStop(0, darken(spec.bodyHex, 0.2));
  grad.addColorStop(1, lighten(spec.bodyHex, 0.1));
  ctx.beginPath();
  ctx.moveTo(0.5 * L, 0);
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const x = (0.5 - f) * L;
    const y = Math.sin(f * Math.PI * 3 + wig) * L * 0.08;
    ctx.lineTo(x, y - L * 0.14);
  }
  for (let i = segs; i >= 0; i--) {
    const f = i / segs;
    const x = (0.5 - f) * L;
    const y = Math.sin(f * Math.PI * 3 + wig) * L * 0.08;
    ctx.lineTo(x, y + L * 0.14);
  }
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Legs / oars
  ctx.strokeStyle = darken(spec.bodyHex, 0.3);
  ctx.lineWidth = L * 0.04;
  const legs = spec.params.legs ?? 0;
  for (let i = 0; i < legs; i++) {
    const x = (0.3 - (i / Math.max(legs, 1)) * 0.6) * L;
    const dir = spec.params.oars ? 1 : i % 2 === 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 0.1 * L, dir * 0.28 * L);
    ctx.stroke();
  }
  // Eye
  ctx.beginPath();
  ctx.arc(0.42 * L, -L * 0.02, L * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = '#14110a';
  ctx.fill();
}

// ───────────────────────── Duck / heron ─────────────────────────

function drawDuck(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, facing: 1 | -1) {
  const L = spec.sizeU;
  ctx.save();
  ctx.scale(facing, 1);

  if (spec.params.heron) {
    // Tall wading bird
    const bob = osc(t, 0.4, 0) * L * 0.01;
    ctx.translate(0, bob);
    // Legs
    ctx.strokeStyle = '#caa23c';
    ctx.lineWidth = L * 0.02;
    for (const x of [-0.04 * L, 0.04 * L]) {
      ctx.beginPath();
      ctx.moveTo(x, 0.1 * L);
      ctx.lineTo(x, 0.46 * L);
      ctx.stroke();
    }
    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.22, L * 0.14, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = spec.bodyHex;
    ctx.fill();
    // Neck (S-curve) + head
    ctx.beginPath();
    ctx.moveTo(0.1 * L, -0.08 * L);
    ctx.quadraticCurveTo(0.28 * L, -0.28 * L, 0.18 * L, -0.42 * L);
    ctx.lineWidth = L * 0.05;
    ctx.strokeStyle = lighten(spec.bodyHex, 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.18 * L, -0.44 * L, L * 0.05, 0, Math.PI * 2);
    ctx.fillStyle = lighten(spec.bodyHex, 0.1);
    ctx.fill();
    // Beak
    ctx.beginPath();
    ctx.moveTo(0.22 * L, -0.45 * L);
    ctx.lineTo(0.42 * L, -0.43 * L);
    ctx.lineTo(0.22 * L, -0.41 * L);
    ctx.closePath();
    ctx.fillStyle = '#e0b53a';
    ctx.fill();
    ctx.restore();
    return;
  }

  // Dabbling duck floating on surface
  const bob = osc(t, 0.7, 0) * L * 0.02;
  ctx.translate(0, bob);
  // Body
  const grad = ctx.createLinearGradient(0, -L * 0.18, 0, L * 0.12);
  grad.addColorStop(0, lighten(spec.bodyHex, 0.2));
  grad.addColorStop(1, darken(spec.bodyHex, 0.15));
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.32, L * 0.18, 0, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  // Tail tip
  ctx.beginPath();
  ctx.moveTo(-0.3 * L, -0.04 * L);
  ctx.lineTo(-0.42 * L, -0.12 * L);
  ctx.lineTo(-0.28 * L, 0.04 * L);
  ctx.closePath();
  ctx.fillStyle = darken(spec.bodyHex, 0.2);
  ctx.fill();
  // Neck + head
  ctx.beginPath();
  ctx.moveTo(0.22 * L, -0.06 * L);
  ctx.quadraticCurveTo(0.4 * L, -0.2 * L, 0.34 * L, -0.32 * L);
  ctx.lineWidth = L * 0.12;
  ctx.lineCap = 'round';
  ctx.strokeStyle = spec.accentHex;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0.34 * L, -0.33 * L, L * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = spec.accentHex;
  ctx.fill();
  // Beak
  ctx.beginPath();
  ctx.moveTo(0.42 * L, -0.33 * L);
  ctx.lineTo(0.54 * L, -0.3 * L);
  ctx.lineTo(0.42 * L, -0.27 * L);
  ctx.closePath();
  ctx.fillStyle = '#e6b84a';
  ctx.fill();
  // Eye
  ctx.beginPath();
  ctx.arc(0.36 * L, -0.35 * L, L * 0.02, 0, Math.PI * 2);
  ctx.fillStyle = '#0d0d0d';
  ctx.fill();
  ctx.restore();
}

// ───────────────────────── Plants ─────────────────────────

function swayAngle(t: number, x: number, segFrac: number): number {
  // §6: rotate by osc(t,0.25,x·0.01)·2.5°, amplitude growing toward the tip.
  return osc(t, 0.25, x * 0.01) * (2.5 * Math.PI / 180) * segFrac;
}

function drawPlantStalks(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, growth: number) {
  const H = spec.sizeU * growth;
  const stalks = Math.round(spec.params.stalkCount ?? 5);
  const leafWidth = spec.params.leafWidth ?? 6;
  const feathery = spec.params.feathery === 1;
  const spread = spec.sizeU * 0.22;

  for (let s = 0; s < stalks; s++) {
    const baseX = (s / Math.max(stalks - 1, 1) - 0.5) * spread * 2;
    const phase = s * 12.7;
    const segCount = 6;
    ctx.save();
    ctx.translate(baseX, 0);
    let px = 0;
    let py = 0;
    let angle = 0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const pts: Array<[number, number]> = [[0, 0]];
    for (let i = 1; i <= segCount; i++) {
      const segFrac = i / segCount;
      angle += swayAngle(t, baseX + phase, segFrac) / segCount;
      const segLen = H / segCount;
      px += Math.sin(angle) * segLen;
      py -= Math.cos(angle) * segLen;
      pts.push([px, py]);
    }
    // Stem
    ctx.moveTo(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
    ctx.lineWidth = Math.max(1, leafWidth * 0.25);
    ctx.strokeStyle = spec.bodyHex;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Leaves / fronds along the stem
    for (let i = 1; i < pts.length; i++) {
      const [lx, ly] = pts[i]!;
      const w = leafWidth * (feathery ? 0.7 : 1) * (0.6 + 0.4 * (i / segCount));
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + dir * w, ly - w * 0.4, lx + dir * w * (feathery ? 1.4 : 1), ly - w * 0.9);
        ctx.lineWidth = feathery ? 0.8 : Math.max(1, w * 0.4);
        ctx.strokeStyle = lerpColor(spec.bodyHex, spec.accentHex, 0.3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Flower (marginals etc.)
  if (spec.params.flower && growth > 0.5) {
    const topX = 0;
    ctx.beginPath();
    ctx.arc(topX, -H * 0.95, spec.sizeU * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = spec.accentHex;
    ctx.fill();
  }
}

function drawPlantRosette(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, growth: number) {
  const H = spec.sizeU * growth;
  const leaves = Math.round(spec.params.leafCount ?? 7);
  const leafWidth = spec.params.leafWidth ?? 12;
  for (let i = 0; i < leaves; i++) {
    const spreadAngle = (i / (leaves - 1) - 0.5) * Math.PI * 0.9;
    const sway = swayAngle(t, i * 20, 1) * 0.6;
    const a = spreadAngle + sway;
    const lx = Math.sin(a) * H * 0.5;
    const ly = -Math.cos(a) * H;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.sin(a) * H * 0.2 + leafWidth * 0.4, -H * 0.45, lx, ly);
    ctx.quadraticCurveTo(Math.sin(a) * H * 0.2 - leafWidth * 0.4, -H * 0.45, 0, 0);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, lx, ly);
    grad.addColorStop(0, lerpColor(spec.bodyHex, '#000', 0.1));
    grad.addColorStop(1, spec.params.bronze ? spec.accentHex : lerpColor(spec.bodyHex, spec.accentHex, 0.4));
    ctx.fillStyle = grad;
    ctx.globalAlpha *= 0.92;
    ctx.fill();
    ctx.globalAlpha /= 0.92;
  }
}

function drawPlantCarpet(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, growth: number) {
  const H = spec.sizeU * growth;
  const blades = Math.round(spec.params.bladeCount ?? 14);
  const width = spec.sizeU * 1.4;
  for (let i = 0; i < blades; i++) {
    const x = (i / (blades - 1) - 0.5) * width;
    const sway = swayAngle(t, x, 1);
    const h = H * (0.6 + 0.4 * ((i * 37) % 10) / 10);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + Math.sin(sway) * h * 0.5, -h * 0.6, x + Math.sin(sway) * h, -h);
    ctx.lineWidth = spec.params.bladeWidth ?? 1.5;
    ctx.strokeStyle = lerpColor(spec.bodyHex, spec.accentHex, (i % 3) / 4);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawPlantFloating(ctx: CanvasRenderingContext2D, spec: SpriteSpec, t: number, growth: number) {
  const S = spec.sizeU * (0.6 + 0.4 * growth);
  const pads = Math.round(spec.params.padCount ?? 6);
  const padSize = spec.params.padSize ?? 5;
  const bob = osc(t, 0.5, spec.sizeU) * 1.5;
  ctx.save();
  ctx.translate(0, bob);
  for (let i = 0; i < pads; i++) {
    const ang = (i / pads) * Math.PI * 2;
    const rr = pads > 1 ? S * 0.3 : 0;
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr * 0.5;
    ctx.beginPath();
    ctx.ellipse(px, py, padSize, padSize * 0.78, ang, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(px, py, padSize * 0.2, px, py, padSize);
    grad.addColorStop(0, lerpColor(spec.bodyHex, '#ffffff', 0.15));
    grad.addColorStop(1, darken(spec.bodyHex, 0.15));
    ctx.fillStyle = grad;
    ctx.fill();
    // Notch for lily pads
    if (spec.params.flower) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * padSize, py + Math.sin(ang) * padSize);
      ctx.lineWidth = 1;
      ctx.strokeStyle = darken(spec.bodyHex, 0.25);
      ctx.stroke();
    }
  }
  // Lily flower
  if (spec.params.flower && growth > 0.4) {
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, padSize * 0.5, padSize * 0.18, a, 0, Math.PI * 2);
      ctx.fillStyle = spec.accentHex;
      ctx.globalAlpha *= 0.9;
      ctx.fill();
      ctx.globalAlpha /= 0.9;
    }
    ctx.beginPath();
    ctx.arc(0, 0, padSize * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#F2D23A';
    ctx.fill();
  }
  ctx.restore();
}

// ───────────────────────── Habitat features ─────────────────────────

function drawFeature(ctx: CanvasRenderingContext2D, spec: SpriteSpec, _t: number) {
  void _t;
  const L = spec.sizeU;
  const p = spec.params;
  if (p.wood) {
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.1, -L * 0.12, L * 0.2, -L * 0.05);
    ctx.quadraticCurveTo(L * 0.5, 0, L * 0.5, L * 0.08);
    ctx.quadraticCurveTo(0, L * 0.18, -L * 0.5, L * 0.12);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, -L * 0.1, 0, L * 0.1);
    grad.addColorStop(0, lighten(spec.bodyHex, 0.15));
    grad.addColorStop(1, darken(spec.bodyHex, 0.2));
    ctx.fillStyle = grad;
    ctx.fill();
  } else if (p.rock || p.shelf) {
    const rocks = p.shelf ? 6 : 4;
    for (let i = 0; i < rocks; i++) {
      const x = (i / (rocks - 1) - 0.5) * L * (p.shelf ? 0.9 : 0.6);
      const rr = L * (p.shelf ? 0.12 : 0.18) * (0.7 + ((i * 31) % 10) / 14);
      ctx.beginPath();
      ctx.ellipse(x, -rr * 0.4 + (p.shelf ? L * 0.08 : 0), rr, rr * 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = lerpColor(spec.bodyHex, spec.accentHex, (i % 2) / 2);
      ctx.fill();
    }
  } else if (p.brush) {
    ctx.strokeStyle = spec.bodyHex;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      const x = (i / 13 - 0.5) * L * 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (((i * 53) % 9) / 9 - 0.5) * 4, -L * (0.5 + (0.4 * ((i * 17) % 10)) / 10));
      ctx.stroke();
    }
  } else if (p.net) {
    ctx.strokeStyle = spec.accentHex;
    ctx.lineWidth = 1;
    ctx.globalAlpha *= 0.6;
    const step = L / 12;
    for (let x = -L / 2; x <= L / 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -L * 0.04);
      ctx.lineTo(x + L * 0.04, L * 0.04);
      ctx.stroke();
    }
    ctx.globalAlpha /= 0.6;
  } else {
    // leaf litter / raft / generic
    for (let i = 0; i < 8; i++) {
      const x = (i / 7 - 0.5) * L;
      ctx.beginPath();
      ctx.ellipse(x, 0, L * 0.1, L * 0.05, (i % 3) - 1, 0, Math.PI * 2);
      ctx.fillStyle = lerpColor(spec.bodyHex, spec.accentHex, (i % 2) / 2);
      ctx.globalAlpha *= 0.85;
      ctx.fill();
      ctx.globalAlpha /= 0.85;
    }
  }
}
