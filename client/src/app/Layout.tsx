import { Outlet } from '@tanstack/react-router';
import { Breadcrumb } from '@/app/Breadcrumb';
import { AIToggle } from '@/app/AIToggle';
import { AuditPanel } from '@/dev/AuditPanel';

/** Root layout shell (spec §2.2): header + skip-link + routed outlet. */
export function Layout() {
  return (
    <div className="flex h-full flex-col bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-water500 focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <header className="flex flex-shrink-0 items-center justify-between border-b border-ink/10 bg-paper/90 px-6 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <LogoMark />
          <div className="leading-tight">
            <h1 className="font-display text-base font-extrabold tracking-tight">EcoTank</h1>
            <p className="text-[11px] text-ink/50">Pond &amp; Fish Tank Ecosystem Simulator</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Breadcrumb />
          <AIToggle />
        </div>
      </header>

      <main id="main" className="min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>

      {import.meta.env.DEV && <AuditPanel />}
    </div>
  );
}

function LogoMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
      <defs>
        <linearGradient id="logoWater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7FB5C9" />
          <stop offset="1" stopColor="#2E5F74" />
        </linearGradient>
      </defs>
      <rect x="3" y="6" width="28" height="24" rx="5" fill="url(#logoWater)" />
      <path d="M3 22 Q9 18 15 22 T27 22 T31 22 V30 H3 Z" fill="#2E5F74" opacity="0.5" />
      <path d="M20 12 q4 1 4 6 q-4 1 -6 -1 q1 -4 2 -5z" fill="#8FBC8F" />
      <circle cx="11" cy="16" r="2.4" fill="#F2A341" />
      <circle cx="10.2" cy="15.4" r="0.6" fill="#13202a" />
    </svg>
  );
}
