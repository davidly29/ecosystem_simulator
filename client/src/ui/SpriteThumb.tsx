import { useEffect, useRef } from 'react';
import type { SpriteSpec } from '@ecotank/shared';
import { drawSprite } from '@/render/sprites/index';

interface SpriteThumbProps {
  spec: SpriteSpec;
  size?: number;
  growth?: number;
  background?: string;
  className?: string;
}

const PLANT_KINDS = new Set(['plantStalks', 'plantRosette', 'plantCarpet']);

/** Renders a procedural sprite into a small canvas (catalogue/rec thumbnails). */
export function SpriteThumb({
  spec,
  size = 72,
  growth = 1,
  background = 'transparent',
  className = '',
}: SpriteThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const scale = (size * 0.78) / spec.sizeU;
    ctx.save();
    if (PLANT_KINDS.has(spec.kind) || spec.kind === 'feature') {
      // Rooted at base: anchor near the bottom, grow upward.
      ctx.translate(size / 2, size * (spec.kind === 'feature' ? 0.6 : 0.92));
      ctx.scale(scale, scale);
    } else {
      ctx.translate(size / 2, size / 2);
      ctx.scale(scale, scale);
    }
    drawSprite(ctx, spec, 0.4, { growth });
    ctx.restore();
  }, [spec, size, growth]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, background }}
      className={className}
    />
  );
}
