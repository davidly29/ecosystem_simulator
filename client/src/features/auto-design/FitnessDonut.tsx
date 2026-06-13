import type { FitnessReport } from '@ecotank/shared';

const AXIS_LABELS: Record<keyof FitnessReport['axes'], string> = {
  viability: 'Viable',
  waterStability: 'Water',
  nutrientLoop: 'Nutrient loop',
  biodiversity: 'Biodiversity',
  aesthetic: 'Aesthetic',
  effort: 'Low effort',
};

const AXIS_COLOUR: Record<string, string> = {
  waterStability: '#2E5F74',
  nutrientLoop: '#5E8C5A',
  biodiversity: '#8B6F47',
  aesthetic: '#B4471F',
  effort: '#D9952B',
};

/** Total fitness donut + the six axis bars (§A7 AutoDesign). */
export function FitnessDonut({ fitness }: { fitness: FitnessReport }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const dash = (fitness.total / 100) * c;

  return (
    <div className="flex items-center gap-3">
      <svg width="68" height="68" viewBox="0 0 68 68" className="flex-shrink-0">
        <circle cx="34" cy="34" r={r} fill="none" stroke="#0000000f" strokeWidth="8" />
        <circle
          cx="34"
          cy="34"
          r={r}
          fill="none"
          stroke="#2E5F74"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          transform="rotate(-90 34 34)"
        />
        <text x="34" y="34" textAnchor="middle" dominantBaseline="central" className="fill-ink text-[18px] font-extrabold">
          {fitness.total}
        </text>
      </svg>
      <div className="grid flex-1 grid-cols-1 gap-0.5">
        {(Object.keys(AXIS_LABELS) as Array<keyof FitnessReport['axes']>)
          .filter((k) => k !== 'viability')
          .map((k) => (
            <div key={k} className="flex items-center gap-1.5">
              <span className="w-20 text-[10px] text-ink/55">{AXIS_LABELS[k]}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/8">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${fitness.axes[k]}%`, backgroundColor: AXIS_COLOUR[k] }}
                />
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
