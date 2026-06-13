interface StepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  size?: 'sm' | 'md';
}

/** Count stepper used in the catalogue tray and recommendation cards. */
export function Stepper({ value, min = 1, max = 999, onChange, size = 'md' }: StepperProps) {
  const dec = () => onChange(Math.max(min, value - 1));
  const inc = () => onChange(Math.min(max, value + 1));
  const btn =
    size === 'sm'
      ? 'h-6 w-6 text-sm'
      : 'h-8 w-8 text-base';
  return (
    <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={dec}
        disabled={value <= min}
        className={`${btn} flex items-center justify-center rounded-md bg-ink/8 font-bold text-ink hover:bg-ink/15 disabled:opacity-40`}
        aria-label="decrease"
      >
        −
      </button>
      <span className={`${size === 'sm' ? 'w-6' : 'w-8'} text-center text-sm font-semibold tabular-nums`}>
        {value}
      </span>
      <button
        onClick={inc}
        disabled={value >= max}
        className={`${btn} flex items-center justify-center rounded-md bg-ink/8 font-bold text-ink hover:bg-ink/15 disabled:opacity-40`}
        aria-label="increase"
      >
        +
      </button>
    </div>
  );
}
