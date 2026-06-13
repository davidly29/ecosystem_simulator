import type { EcosystemConfig, RenderSnapshot } from '@ecotank/shared';
import { VW, VH, buildScene, pickHit } from '@/render/frame';
import type { Frame, HitTarget, Scene, CreatureInstance } from '@/render/frame';
import { snapshotMemo } from '@ecotank/shared';
import { useStore } from '@/state/store';
import { drawBackground } from '@/render/layers/background';
import { drawWaterBody } from '@/render/layers/waterBody';
import { drawSubstrate } from '@/render/layers/substrateLayer';
import { drawPlants } from '@/render/layers/plantLayer';
import { drawWildlife } from '@/render/layers/wildlifeLayer';
import { drawSurface } from '@/render/layers/surfaceLayer';
import { drawOverlay } from '@/render/layers/overlayLayer';

export interface PickInfo {
  hit: HitTarget;
  clientX: number;
  clientY: number;
}

interface RendererOptions {
  onPick?: (pick: PickInfo | null) => void;
}

/**
 * Owns the canvas ctx, layer pipeline, single rAF loop and DPR/resize handling
 * (§5). Reads the Zustand store transiently inside the tick (store.getState()),
 * never via React.
 */
export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: RendererOptions;

  private raf = 0;
  private active = false;
  private t = 0;
  private lastNow = 0;

  // Reduced motion (§3.2 / §4.5): freeze ambient oscillators + idle movement so
  // the scene is a still snapshot the user scrubs manually. Read live so toggling
  // the OS setting takes effect without a reload.
  private reducedMotion = false;
  private mql: MediaQueryList | null = null;

  private dpr = 1;
  private cssW = 0;
  private cssH = 0;
  private scale = 1;
  private offX = 0;
  private offY = 0;

  private scene: Scene;
  private instances = new Map<string, CreatureInstance[]>();
  private lastHits: HitTarget[] = [];
  private mouse: { x: number; y: number } | null = null;

  private ro: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, opts: RendererOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;
    this.opts = opts;
    this.scene = buildScene('tank');

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);

    if (typeof window.matchMedia === 'function') {
      this.mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.mql.matches;
      this.mql.addEventListener('change', this.onMotionPref);
    }

    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mouseleave', this.onMouseLeave);
    canvas.addEventListener('click', this.onClick);
  }

  // ── Lifecycle ──

  start(): void {
    if (this.active) return;
    this.active = true;
    this.lastNow = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  dispose(): void {
    this.stop();
    this.ro?.disconnect();
    this.mql?.removeEventListener('change', this.onMotionPref);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.canvas.removeEventListener('click', this.onClick);
  }

  // ── Resize / DPR ──

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, rect.width);
    this.cssH = Math.max(1, rect.height);
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);

    // Uniform scale to fit the 1600×700 virtual space, letterboxed.
    this.scale = Math.min(this.cssW / VW, this.cssH / VH);
    this.offX = (this.cssW - VW * this.scale) / 2;
    this.offY = (this.cssH - VH * this.scale) / 2;
  }

  // ── The loop ──

  private loop = (now: number): void => {
    if (!this.active) return;
    let dt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (dt > 0.1) dt = 0.1; // clamp huge gaps (tab switch)

    // Ambient motion (sway/ripple/idle swim) freezes under reduced motion; the
    // sim clock (playback) still advances so the user sees real state changes.
    const animDt = this.reducedMotion ? 0 : dt;
    this.t += animDt;

    const state = useStore.getState();
    if (state.simulation.playing) {
      state.advanceSim(dt * state.simulation.playbackSpeed);
    }
    const s2 = useStore.getState();
    const snapshot = snapshotMemo(s2.config, s2.simulation.simDays);
    this.drawFrame(snapshot, animDt);

    this.raf = requestAnimationFrame(this.loop);
  };

  private onMotionPref = (e: MediaQueryListEvent): void => {
    this.reducedMotion = e.matches;
  };

  /** Single static draw of an explicit config (mini-preview on Screen 4). */
  renderStatic(config: EcosystemConfig, simDays: number): void {
    const snapshot = snapshotMemo(config, simDays);
    this.drawFrame(snapshot, 0);
  }

  private drawFrame(snapshot: RenderSnapshot, dt: number): void {
    const ctx = this.ctx;
    if (this.scene.environment !== snapshot.environment) {
      this.scene = buildScene(snapshot.environment);
      this.instances.clear();
    }

    // Clear (device space) then set virtual transform.
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.setTransform(
      this.scale * this.dpr,
      0,
      0,
      this.scale * this.dpr,
      this.offX * this.dpr,
      this.offY * this.dpr,
    );

    const frame: Frame = {
      ctx,
      snapshot,
      scene: this.scene,
      t: this.t,
      dt,
      instances: this.instances,
      hits: [],
      mouse: this.mouse,
    };

    // Painter's algorithm, back → front (§5).
    drawBackground(frame);
    drawWaterBody(frame);
    drawSubstrate(frame);
    drawPlants(frame);
    drawWildlife(frame);
    drawSurface(frame);
    drawOverlay(frame);

    this.lastHits = frame.hits;
  }

  // ── Pointer ──

  private toVirtual(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offX) / this.scale,
      y: (clientY - rect.top - this.offY) / this.scale,
    };
  }

  private onMouseMove = (e: MouseEvent): void => {
    this.mouse = this.toVirtual(e.clientX, e.clientY);
  };

  private onMouseLeave = (): void => {
    this.mouse = null;
  };

  private onClick = (e: MouseEvent): void => {
    const v = this.toVirtual(e.clientX, e.clientY);
    const hit = pickHit(this.lastHits, v.x, v.y);
    if (this.opts.onPick) {
      this.opts.onPick(hit ? { hit, clientX: e.clientX, clientY: e.clientY } : null);
    }
  };
}
