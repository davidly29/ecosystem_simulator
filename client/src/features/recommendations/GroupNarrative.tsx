import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from '@/state/store';
import type { Intention, RecommendationSet, NarrateRequest } from '@ecotank/shared';
import { streamNarrate } from '@/lib/ai';
import { AIBadge } from '@/ui/AIBadge';
import { OfflinePill } from '@/ui/OfflinePill';

export type NarrateGroup = NarrateRequest['group'];

interface GroupNarrativeProps {
  group: NarrateGroup;
  rec: RecommendationSet;
  intention: Intention;
  children: ReactNode; // the deterministic RecCards (v1.0 bullets)
}

/**
 * F3 narration wrapper (§5.5). Streams a narrative for the group over SSE from
 * the backend (lazy, on first mount), keeps the deterministic bullets behind
 * "show details", and degrades to just the bullets when AI is off or offline.
 */
export function GroupNarrative({ group, rec, children }: GroupNarrativeProps) {
  const aiEnabled = useStore((s) => s.aiEnabled);
  const config = useStore((s) => s.config);
  const logAudit = useStore((s) => s.logAudit);
  const bumpAiCalls = useStore((s) => s.bumpAiCalls);

  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'streaming' | 'done' | 'offline'>('idle');
  const [showDetails, setShowDetails] = useState(false);
  const fired = useRef(false);

  useEffect(() => {
    if (!aiEnabled || fired.current) return;
    fired.current = true;
    if (bumpAiCalls() > 40) {
      setStatus('offline');
      return;
    }
    setStatus('streaming');
    setText('');
    const t0 = Date.now();
    void streamNarrate(
      { config, recommendations: rec, group },
      {
        onToken: (delta) => setText((prev) => prev + delta),
        onDone: () => {
          logAudit({ ts: Date.now(), task: 'narrate', hash: '-', latencyMs: Date.now() - t0, repairs: 0, verdict: 'ok' });
          setStatus('done');
        },
        onError: () => {
          logAudit({ ts: Date.now(), task: 'narrate', hash: '-', latencyMs: Date.now() - t0, repairs: 0, verdict: 'network' });
          setStatus('offline');
        },
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiEnabled]);

  if (!aiEnabled) return <>{children}</>;

  return (
    <div className="space-y-2">
      <div className="rounded-lg bg-gradient-to-br from-water300/10 to-leaf300/10 p-3">
        <div className="mb-1 flex items-center gap-2">
          <AIBadge />
          {status === 'offline' && <OfflinePill />}
        </div>
        {status === 'offline' && !text ? (
          <p className="text-xs text-ink/50">Showing the standard recommendations below.</p>
        ) : (
          <p className="text-sm leading-snug text-ink/80">
            {text}
            {status === 'streaming' && <span className="ml-0.5 animate-pulse">▍</span>}
          </p>
        )}
        <button
          onClick={() => setShowDetails((v) => !v)}
          className="mt-2 text-[11px] font-semibold text-water700 hover:underline"
        >
          {showDetails ? 'Hide details' : 'Show details'}
        </button>
      </div>
      {(showDetails || status === 'offline') && <div className="space-y-2">{children}</div>}
    </div>
  );
}
