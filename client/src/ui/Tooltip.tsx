import type { ReactNode } from 'react';
import { useState } from 'react';

interface TooltipProps {
  label: string;
  children: ReactNode;
}

/** Lightweight hover tooltip (CSS-positioned, no portal). */
export function Tooltip({ label, children }: TooltipProps) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      {open && (
        <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-56 -translate-x-1/2 rounded-md bg-ink px-3 py-2 text-center text-xs leading-snug text-paper shadow-lg">
          {label}
        </span>
      )}
    </span>
  );
}
