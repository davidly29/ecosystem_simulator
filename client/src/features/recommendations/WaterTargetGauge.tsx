import type { Range, WildlifeEntity } from '@ecotank/shared';

interface WaterTargetGaugeProps {
  species: WildlifeEntity[];
  target: { ph: Range; tempC: Range; hardnessDGH: Range };
}

interface AxisDef {
  key: 'ph' | 'tempC' | 'hardnessDGH';
  label: string;
  unit: string;
  domain: Range;
  pick: (w: WildlifeEntity) => Range;
}

const AXES: AxisDef[] = [
  { key: 'ph', label: 'pH', unit: '', domain: [4, 9], pick: (w) => w.water.ph },
  { key: 'tempC', label: 'Temperature', unit: '°C', domain: [0, 32], pick: (w) => w.water.tempC },
  { key: 'hardnessDGH', label: 'Hardness', unit: ' dGH', domain: [0, 25], pick: (w) => w.water.hardnessDGH },
];

export function WaterTargetGauge({ species, target }: WaterTargetGaugeProps) {
  return (
    <div className="space-y-3 rounded-xl border border-ink/10 bg-white/40 p-4">
      <h3 className="text-sm font-bold uppercase tracking-wide text-ink/60">Water target</h3>
      {AXES.map((axis) => {
        const band = target[axis.key];
        const empty = band[0] > band[1];
        return (
          <div key={axis.key}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold">{axis.label}</span>
              <span className={empty ? 'text-severity-required' : 'text-ink/60'}>
                {empty
                  ? 'No overlap!'
                  : `${round(band[0])}–${round(band[1])}${axis.unit}`}
              </span>
            </div>
            <div className="relative h-7 w-full rounded bg-ink/5">
              {/* Each species band */}
              {species.map((w, i) => {
                const r = axis.pick(w);
                const a = pct(r[0], axis.domain);
                const b = pct(r[1], axis.domain);
                return (
                  <div
                    key={w.id}
                    title={`${w.name}: ${round(r[0])}–${round(r[1])}${axis.unit}`}
                    className="absolute h-1.5 rounded-full bg-water-light/70"
                    style={{ left: `${a}%`, width: `${Math.max(1, b - a)}%`, top: `${4 + i * 3}px` }}
                  />
                );
              })}
              {/* Target band (bold) */}
              {!empty && (
                <div
                  className="absolute top-0 h-full rounded border-2 border-water-dark bg-water-dark/20"
                  style={{
                    left: `${pct(band[0], axis.domain)}%`,
                    width: `${Math.max(1, pct(band[1], axis.domain) - pct(band[0], axis.domain))}%`,
                  }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function pct(v: number, domain: Range): number {
  return Math.max(0, Math.min(100, ((v - domain[0]) / (domain[1] - domain[0])) * 100));
}

function round(v: number): number {
  return Math.round(v * 10) / 10;
}
