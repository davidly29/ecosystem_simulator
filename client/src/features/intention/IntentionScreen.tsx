import { useStore } from '@/state/store';
import type { Intention } from '@ecotank/shared';
import { BriefInput } from '@/features/intention/BriefInput';

interface Option {
  intention: Intention;
  title: string;
  caption: string;
  icon: JSX.Element;
}

const OPTIONS: Option[] = [
  {
    intention: 'sustainability',
    title: 'Self-Sustaining',
    caption: 'Minimise feeding & maintenance',
    icon: <ClosedLoopIcon />,
  },
  {
    intention: 'wildlife',
    title: 'Wildlife Habitat',
    caption: 'Maximise biodiversity & native species',
    icon: <FrogIcon />,
  },
  {
    intention: 'aesthetic',
    title: 'Aesthetic Showcase',
    caption: 'Prioritise colour, form & visual drama',
    icon: <LilyIcon />,
  },
];

export function IntentionScreen() {
  const intention = useStore((s) => s.config.intention);
  const intentionChosen = useStore((s) => s.intentionChosen);
  const selectIntention = useStore((s) => s.selectIntention);

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col items-center justify-center gap-8 px-6 py-8">
      <div className="text-center">
        <h2 className="text-2xl font-extrabold">What is your goal?</h2>
        <p className="mt-1 text-ink/60">This shapes which plants and companions we recommend.</p>
      </div>

      <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-3">
        {OPTIONS.map((opt) => {
          const selected = intentionChosen && intention === opt.intention;
          return (
            <button
              key={opt.intention}
              onClick={() => selectIntention(opt.intention)}
              className={`flex flex-col items-center gap-3 rounded-2xl border-2 bg-white/50 px-6 py-8 text-center transition-all ${
                selected
                  ? 'border-water-dark shadow-lg'
                  : 'border-transparent shadow hover:border-water-dark/40'
              }`}
            >
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-paper">
                {opt.icon}
              </div>
              <h3 className="text-lg font-bold">{opt.title}</h3>
              <p className="text-sm text-ink/60">{opt.caption}</p>
            </button>
          );
        })}
      </div>

      {intentionChosen && <BriefInput />}
    </div>
  );
}

function ClosedLoopIcon() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
      <path
        d="M28 8 a20 20 0 1 1 -14 6"
        stroke="#2E5F74"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M28 2 l8 8 l-8 6 z" fill="#5E8C5A" />
      <circle cx="28" cy="28" r="7" fill="#8FBC8F" />
    </svg>
  );
}

function FrogIcon() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <ellipse cx="28" cy="34" rx="20" ry="15" fill="#6B8E4E" />
      <ellipse cx="13" cy="40" rx="7" ry="11" fill="#5E7E44" transform="rotate(25 13 40)" />
      <ellipse cx="43" cy="40" rx="7" ry="11" fill="#5E7E44" transform="rotate(-25 43 40)" />
      <circle cx="19" cy="18" r="8" fill="#7BA05B" />
      <circle cx="37" cy="18" r="8" fill="#7BA05B" />
      <circle cx="19" cy="18" r="4" fill="#14110a" />
      <circle cx="37" cy="18" r="4" fill="#14110a" />
      <path d="M20 38 q8 6 16 0" stroke="#3E5630" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function LilyIcon() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56">
      <ellipse cx="28" cy="40" rx="22" ry="8" fill="#3F7A44" />
      <path d="M28 40 L40 38" stroke="#2E5F36" strokeWidth="2" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <ellipse
            key={i}
            cx={28 + Math.cos(a) * 6}
            cy={26 + Math.sin(a) * 6}
            rx="7"
            ry="3"
            fill="#F2D9E8"
            transform={`rotate(${(a * 180) / Math.PI} ${28 + Math.cos(a) * 6} ${26 + Math.sin(a) * 6})`}
          />
        );
      })}
      <circle cx="28" cy="26" r="4" fill="#F2C233" />
    </svg>
  );
}
