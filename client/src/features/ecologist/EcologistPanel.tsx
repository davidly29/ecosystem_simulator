import { useMemo, useRef, useState } from 'react';
import { useStore } from '@/state/store';
import type { Citation } from '@ecotank/shared';
import { getWildlife, snapshotMemo, buildRecommendations } from '@ecotank/shared';
import { streamEcologist } from '@/lib/ai';
import { sendFeedback } from '@/lib/api';
import { AIBadge } from '@/ui/AIBadge';
import { OfflinePill } from '@/ui/OfflinePill';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  citations?: Citation[];
  whatIf?: { deltaDescription: string; fitnessBefore: number; fitnessAfter: number; conflicts: number };
  requestHash?: string;
  rated?: 1 | -1;
}

/** F4 — grounded chat panel on the Simulation screen (§5.5). Streams from the backend. */
export function EcologistPanel({ onClose }: { onClose: () => void }) {
  const config = useStore((s) => s.config);
  const simDays = useStore((s) => s.simulation.simDays);
  const logAudit = useStore((s) => s.logAudit);
  const bumpAiCalls = useStore((s) => s.bumpAiCalls);

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'thinking' | 'retrieving' | 'streaming'>('idle');
  const [offline, setOffline] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const snapshot = useMemo(() => snapshotMemo(config, simDays), [config, simDays]);
  const chips = useMemo(() => suggestionChips(config.environment, snapshot), [config.environment, snapshot]);

  const scrollDown = () =>
    requestAnimationFrame(() => scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight));

  function patchLast(patch: Partial<ChatTurn> | ((t: ChatTurn) => Partial<ChatTurn>)): void {
    setTurns((prev) => {
      const next = [...prev];
      const i = next.length - 1;
      const cur = next[i];
      if (!cur || cur.role !== 'assistant') return prev;
      next[i] = { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) };
      return next;
    });
  }

  async function send(question: string) {
    if (!question.trim() || status !== 'idle') return;
    setOffline(false);
    const history = turns.map((t) => ({ role: t.role, text: t.text }));
    setTurns((prev) => [...prev, { role: 'user', text: question.trim() }, { role: 'assistant', text: '' }]);
    setInput('');

    if (bumpAiCalls() > 40) {
      setOffline(true);
      patchLast({ text: 'The AI assistant is resting — switch to deterministic mode or try later.' });
      return;
    }

    setStatus('thinking');
    const t0 = Date.now();
    const controller = new AbortController();
    abortRef.current = controller;
    void buildRecommendations(config); // keep the engine warm for client-side grounding

    await streamEcologist(
      { config, question: question.trim(), simDays, history },
      {
        onStatus: (s) => setStatus(s),
        onToken: (delta) => {
          patchLast((t) => ({ text: t.text + delta }));
          scrollDown();
        },
        onCitations: (citations) => patchLast({ citations }),
        onWhatIf: (w) => patchLast({ whatIf: w }),
        onDone: (requestHash) => {
          patchLast({ requestHash });
          logAudit({ ts: Date.now(), task: 'ecologist', hash: requestHash, latencyMs: Date.now() - t0, repairs: 0, verdict: 'ok' });
          setStatus('idle');
          scrollDown();
        },
        onError: (reason) => {
          setOffline(true);
          setStatus('idle');
          logAudit({ ts: Date.now(), task: 'ecologist', hash: '-', latencyMs: Date.now() - t0, repairs: 0, verdict: reason as never });
        },
      },
      controller.signal,
    );
  }

  function rate(i: number, rating: 1 | -1): void {
    const turn = turns[i];
    if (!turn?.requestHash) return;
    setTurns((prev) => prev.map((t, j) => (j === i ? { ...t, rated: rating } : t)));
    void sendFeedback({ feature: 'ecologist', rating, requestHash: turn.requestHash });
  }

  function stop(): void {
    abortRef.current?.abort();
    setStatus('idle');
  }

  return (
    <aside className="flex h-full w-80 flex-shrink-0 flex-col border-l border-ink/10 bg-paper/95">
      <header className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <span>🪶</span>
          <h3 className="text-sm font-bold">Ask the Ecologist</h3>
          <AIBadge label="AI" />
        </div>
        <button onClick={onClose} className="text-ink/40 hover:text-ink" aria-label="close">
          ✕
        </button>
      </header>

      <div ref={scrollRef} className="scroll-slim min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {turns.length === 0 && (
          <p className="text-xs text-ink/45">
            Ask anything about this ecosystem. &quot;What if&quot; questions are answered by actually running the engine.
          </p>
        )}
        {turns.map((t, i) => (
          <div key={i} className={t.role === 'user' ? 'text-right' : ''}>
            <div
              className={`inline-block max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                t.role === 'user' ? 'bg-water700 text-paper' : 'bg-white/70 text-ink/85'
              }`}
            >
              {t.text || (t.role === 'assistant' && status !== 'idle' ? <span className="text-ink/40">…</span> : null)}
            </div>
            {t.whatIf && (
              <div className="mt-1 inline-flex flex-col gap-0.5 rounded-lg bg-ink/5 px-2 py-1 text-left text-[10px] text-ink/60">
                <span className="font-semibold">engine · {t.whatIf.deltaDescription}</span>
                <span>
                  fitness {t.whatIf.fitnessBefore} → {t.whatIf.fitnessAfter}
                  {t.whatIf.conflicts > 0 && ` · ${t.whatIf.conflicts} conflict(s)`}
                </span>
              </div>
            )}
            {t.citations && t.citations.length > 0 && (
              <div className="mt-1 flex flex-col gap-1 text-left">
                {t.citations.map((c) => (
                  <details key={c.n} className="rounded-lg bg-ink/5 px-2 py-1 text-[10px] text-ink/60">
                    <summary className="cursor-pointer font-semibold">
                      [{c.n}] {c.title}
                    </summary>
                    <p className="mt-1 text-ink/55">{c.snippet}…</p>
                  </details>
                ))}
              </div>
            )}
            {t.role === 'assistant' && t.requestHash && (
              <div className="mt-1 flex gap-1 text-[11px]">
                <button onClick={() => rate(i, 1)} className={t.rated === 1 ? 'opacity-100' : 'opacity-40 hover:opacity-80'} aria-label="helpful">
                  👍
                </button>
                <button onClick={() => rate(i, -1)} className={t.rated === -1 ? 'opacity-100' : 'opacity-40 hover:opacity-80'} aria-label="not helpful">
                  👎
                </button>
              </div>
            )}
          </div>
        ))}
        {status === 'retrieving' && <p className="text-xs text-ink/40">Looking up care guidance…</p>}
        {status === 'thinking' && <p className="text-xs text-ink/40">Consulting the engine…</p>}
        {status === 'streaming' && (
          <button onClick={stop} className="text-[11px] font-semibold text-ink/50 hover:text-ink">
            ◼ Stop
          </button>
        )}
        {offline && <OfflinePill onRetry={() => send(turns[turns.length - 2]?.text ?? '')} />}
      </div>

      {turns.length === 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2">
          {chips.map((c) => (
            <button
              key={c}
              onClick={() => send(c)}
              className="rounded-full bg-ink/5 px-2.5 py-1 text-[11px] text-ink/70 hover:bg-ink/10"
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 border-t border-ink/10 p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your ecosystem…"
          className="min-w-0 flex-1 rounded-lg border border-ink/15 bg-white/60 px-3 py-2 text-sm outline-none focus:border-water700"
        />
        <button
          type="submit"
          disabled={status !== 'idle'}
          className="rounded-lg bg-water700 px-3 py-2 text-sm font-semibold text-paper disabled:opacity-50"
        >
          →
        </button>
      </form>
    </aside>
  );
}

function suggestionChips(environment: string, snapshot: ReturnType<typeof snapshotMemo>): string[] {
  const chips: string[] = [];
  const dormant = snapshot.wildlife.find((w) => w.activity === 'dormant');
  if (dormant) chips.push(`Why is the ${getWildlife(dormant.wildlifeId).name} dormant?`);
  const breeding = snapshot.wildlife.find((w) => w.activity === 'breeding');
  if (breeding) chips.push(`What's happening with the ${getWildlife(breeding.wildlifeId).name}?`);
  chips.push(environment === 'pond' ? 'What if I add koi?' : 'What if I add a betta?');
  chips.push('Is my water staying clear?');
  return chips.slice(0, 4);
}
