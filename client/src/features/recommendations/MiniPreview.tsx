import { useEffect, useRef } from 'react';
import type { EcosystemConfig } from '@ecotank/shared';
import { Renderer } from '@/render/Renderer';

interface MiniPreviewProps {
  config: EcosystemConfig;
  /** Day to render the static preview at (established-looking). */
  previewDay?: number;
}

/** Static single-draw preview of the accepted set — no animation loop (§4). */
export function MiniPreview({ config, previewDay = 120 }: MiniPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Renderer | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new Renderer(canvas);
    rendererRef.current = renderer;
    const ro = new ResizeObserver(() => renderer.renderStatic(config, previewDay));
    ro.observe(canvas);
    // Initial draw after layout settles.
    requestAnimationFrame(() => renderer.renderStatic(config, previewDay));
    return () => {
      ro.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redraw whenever the accepted set / environment changes.
  useEffect(() => {
    rendererRef.current?.renderStatic(config, previewDay);
  });

  return (
    <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-ink/10 bg-[#1c1c1c] shadow-inner">
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
