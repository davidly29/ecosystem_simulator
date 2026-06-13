import { useNavigate } from '@tanstack/react-router';
import { useStore, VOLUME_PRESETS } from '@/state/store';
import { PATHS } from '@/app/routes';
import type { EnvironmentType } from '@ecotank/shared';
import { Button } from '@/ui/Button';

export function EnvironmentScreen() {
  const navigate = useNavigate();
  const environment = useStore((s) => s.config.environment);
  const environmentChosen = useStore((s) => s.environmentChosen);
  const volume = useStore((s) => s.config.volumeLitres);
  const selectEnvironment = useStore((s) => s.selectEnvironment);
  const setVolume = useStore((s) => s.setVolume);
  const goNext = () => navigate({ to: PATHS.intention });

  const ready = environmentChosen && volume > 0;

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col items-center justify-center gap-8 px-6 py-8">
      <div className="text-center">
        <h2 className="text-2xl font-extrabold">Where will life take hold?</h2>
        <p className="mt-1 text-ink/60">Choose the kind of aquatic world you want to build.</p>
      </div>

      <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2">
        <EnvCard
          env="pond"
          title="Outdoor Pond"
          subtitle="A living garden ecosystem, open to the sky"
          selected={environmentChosen && environment === 'pond'}
          onSelect={() => selectEnvironment('pond')}
        />
        <EnvCard
          env="tank"
          title="Indoor Fish Tank"
          subtitle="A controlled aquatic world on your desk"
          selected={environmentChosen && environment === 'tank'}
          onSelect={() => selectEnvironment('tank')}
        />
      </div>

      {environmentChosen && (
        <div className="w-full max-w-xl rounded-xl border border-ink/10 bg-white/40 p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-sm font-semibold">Volume</span>
            <span className="text-sm text-ink/60">
              {volume > 0 ? `${volume.toLocaleString()} L` : 'Pick a size'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {VOLUME_PRESETS[environment].map((preset) => (
              <button
                key={preset}
                onClick={() => setVolume(preset)}
                className={`rounded-lg border px-2 py-3 text-sm font-semibold transition-colors ${
                  volume === preset
                    ? 'border-water-dark bg-water-dark text-paper'
                    : 'border-ink/15 hover:border-water-dark/50'
                }`}
              >
                {preset.toLocaleString()} L
              </button>
            ))}
          </div>
        </div>
      )}

      <Button disabled={!ready} onClick={goNext}>
        Choose your inhabitants →
      </Button>
    </div>
  );
}

interface EnvCardProps {
  env: EnvironmentType;
  title: string;
  subtitle: string;
  selected: boolean;
  onSelect: () => void;
}

function EnvCard({ env, title, subtitle, selected, onSelect }: EnvCardProps) {
  return (
    <button
      onClick={onSelect}
      className={`flex flex-col overflow-hidden rounded-2xl border-2 text-left transition-all ${
        selected
          ? 'border-water-dark shadow-lg'
          : 'border-transparent shadow hover:border-water-dark/40'
      }`}
    >
      {env === 'pond' ? <PondThumb /> : <TankThumb />}
      <div className="bg-white/60 px-5 py-3">
        <h3 className="font-bold">{title}</h3>
        <p className="text-sm text-ink/60">{subtitle}</p>
      </div>
    </button>
  );
}

function PondThumb() {
  return (
    <svg viewBox="0 0 320 180" className="h-44 w-full">
      <rect width="320" height="180" fill="#BCD9E0" />
      <rect width="320" height="70" fill="#CDE3D2" />
      <circle cx="270" cy="32" r="18" fill="#F4E3A1" />
      <path d="M0 70 Q80 55 160 70 T320 70 V180 H0 Z" fill="#5E8C7E" />
      <path d="M0 86 Q90 74 200 92 T320 90 V180 H0 Z" fill="#3E7E8E" />
      <path d="M0 110 Q120 96 240 116 T320 116 V180 H0 Z" fill="#2E5F74" />
      <ellipse cx="120" cy="120" rx="34" ry="9" fill="#3F7A44" />
      <ellipse cx="150" cy="118" rx="10" ry="3.5" fill="#F2D9E8" />
      <path d="M40 70 q4 -26 10 -30 q5 8 2 30z" fill="#5E8C5A" />
      <path d="M48 70 q8 -22 16 -24 q2 10 -4 24z" fill="#6B9E5E" />
      <ellipse cx="220" cy="150" rx="16" ry="5" fill="#E8623A" />
    </svg>
  );
}

function TankThumb() {
  return (
    <svg viewBox="0 0 320 180" className="h-44 w-full">
      <rect width="320" height="180" fill="#E7E0CE" />
      <rect x="34" y="20" width="252" height="128" rx="6" fill="#7FB5C9" />
      <rect x="34" y="20" width="252" height="128" rx="6" fill="url(#tankGrad)" />
      <defs>
        <linearGradient id="tankGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#86C0D2" />
          <stop offset="1" stopColor="#2E5F74" />
        </linearGradient>
      </defs>
      <rect x="34" y="128" width="252" height="20" fill="#C9A876" />
      <rect x="30" y="148" width="260" height="16" rx="3" fill="#8B6F47" />
      <path d="M90 128 q3 -50 8 -54 q5 12 1 54z" fill="#3E6B47" />
      <path d="M100 128 q9 -40 16 -42 q2 14 -5 42z" fill="#5E8C5A" />
      <path d="M210 128 q-3 -34 4 -40 q7 10 3 40z" fill="#6FAE5E" />
      <ellipse cx="170" cy="72" rx="20" ry="9" fill="#2E8BC0" />
      <rect x="150" y="70" width="40" height="4" fill="#E63946" />
      <circle cx="186" cy="70" r="1.6" fill="#13202a" />
    </svg>
  );
}
