import type { ReactNode } from 'react';

interface PillProps {
  children: ReactNode;
  tone?: 'neutral' | 'water' | 'plant' | 'earth';
  className?: string;
  title?: string;
}

const TONES: Record<NonNullable<PillProps['tone']>, string> = {
  neutral: 'bg-ink/8 text-ink/80',
  water: 'bg-water-light/30 text-water-dark',
  plant: 'bg-plant-light/30 text-[#3c5e3a]',
  earth: 'bg-earth-light/40 text-[#6b5232]',
};

export function Pill({ children, tone = 'neutral', className = '', title }: PillProps) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
