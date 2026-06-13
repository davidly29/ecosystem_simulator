import { useState, type ReactNode } from 'react';

interface RecGroupProps {
  index: number;
  title: string;
  count: number;
  children: ReactNode;
  defaultOpen?: boolean;
}

/** A collapsible recommendation group (§4 — four in fixed order). */
export function RecGroup({ index, title, count, children, defaultOpen = true }: RecGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-xl border border-ink/10 bg-white/30">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 font-bold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-water-dark text-xs text-paper">
            {index}
          </span>
          {title}
          <span className="text-sm font-normal text-ink/40">({count})</span>
        </span>
        <span className="text-ink/40">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="space-y-2 px-4 pb-4">{children}</div>}
    </section>
  );
}
