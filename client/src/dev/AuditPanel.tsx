import { useState } from 'react';
import { useStore } from '@/state/store';

/**
 * Dev-visible audit surface for the whole AI layer (§A6.4 step 5). Logs every
 * gate action: task, latency, repairs, verdict. Collapsed by default.
 */
export function AuditPanel() {
  const log = useStore((s) => s.aiAuditLog);
  const calls = useStore((s) => s.aiCallCount);
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-2 left-2 z-50 font-mono text-[10px]">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded bg-ink/80 px-2 py-1 font-bold text-paper shadow"
      >
        AI audit ({log.length}) · {calls} calls {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="mt-1 max-h-64 w-96 overflow-y-auto rounded bg-ink/90 p-2 text-paper shadow-xl">
          {log.length === 0 && <p className="text-paper/50">No AI calls yet.</p>}
          {[...log].reverse().map((e, i) => (
            <div
              key={i}
              className={`flex justify-between gap-2 border-b border-white/10 py-0.5 ${
                e.verdict === 'ok' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              <span>{e.task}</span>
              <span>{e.verdict}{e.repairs ? ` ·repair${e.repairs}` : ''}{e.note ? ` ·${e.note}` : ''}</span>
              <span className="text-paper/50">{e.latencyMs}ms</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
