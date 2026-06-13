import { useEffect, useMemo, useRef } from 'react';
import { Renderer, type PickInfo } from '@/render/Renderer';
import { useStore } from '@/state/store';
import { describeScene } from '@/features/simulation/describeScene';

interface CanvasHostProps {
  onPick: (pick: PickInfo | null) => void;
}

/**
 * Mounts a live Renderer (rAF loop, disposed on unmount, §5) and exposes the
 * scene to assistive tech (§3.2): the canvas is `role="img"` with a live
 * aria-label, and a visually-hidden data table mirrors the ecosystem contents so
 * screen-reader users get the same information without pixels.
 *
 * It subscribes only to the *integer* sim day (not the 60fps float), so the
 * mirror updates without provoking per-frame React re-renders — the canvas draws
 * itself from the store transiently in rAF, independent of React.
 */
export function CanvasHost({ onPick }: CanvasHostProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  const config = useStore((s) => s.config);
  const dayKey = useStore((s) => Math.floor(s.simulation.simDays));
  const scene = useMemo(() => describeScene(config, dayKey), [config, dayKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new Renderer(canvas, { onPick: (p) => onPickRef.current(p) });
    renderer.start();
    return () => renderer.dispose();
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={scene.label}
        aria-describedby="eco-scene-table"
        className="block h-full w-full"
      />
      {/* Visually-hidden mirror + polite live region (§3.2). */}
      <div className="sr-only">
        <p aria-live="polite">{scene.live}</p>
        <table id="eco-scene-table">
          <caption>Ecosystem contents — {scene.timeLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Animal</th>
              <th scope="col">Count</th>
              <th scope="col">State</th>
            </tr>
          </thead>
          <tbody>
            {scene.wildlife.length === 0 ? (
              <tr>
                <td colSpan={3}>No animals stocked.</td>
              </tr>
            ) : (
              scene.wildlife.map((w) => (
                <tr key={w.name}>
                  <td>{w.name}</td>
                  <td>{w.count}</td>
                  <td>{w.activity}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {scene.plants.length > 0 && (
          <table>
            <caption>Plants</caption>
            <thead>
              <tr>
                <th scope="col">Plant</th>
                <th scope="col">Growth</th>
              </tr>
            </thead>
            <tbody>
              {scene.plants.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{p.growthPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
