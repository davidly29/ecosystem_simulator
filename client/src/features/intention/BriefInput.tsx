import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useStore } from '@/state/store';
import { PATHS } from '@/app/routes';
import type { DesignBrief } from '@ecotank/shared';
import { parseBrief } from '@/lib/ai';
import { Button } from '@/ui/Button';
import { OfflinePill } from '@/ui/OfflinePill';

/**
 * F2 intake fork on the Intention screen (§A7). "Design it for me ✨" parses the
 * brief (AI on) or runs Tier 1 from intention alone (AI off / no text).
 */
export function BriefInput() {
  const aiEnabled = useStore((s) => s.aiEnabled);
  const environment = useStore((s) => s.config.environment);
  const intention = useStore((s) => s.config.intention);
  const runAutoDesign = useStore((s) => s.runAutoDesign);
  const logAudit = useStore((s) => s.logAudit);
  const navigate = useNavigate();
  const goNext = () => navigate({ to: PATHS.catalogue });

  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [degraded, setDegraded] = useState(false);

  async function handleDesign() {
    setDegraded(false);
    if (aiEnabled && text.trim()) {
      setLoading(true);
      const t0 = Date.now();
      const outcome = await parseBrief(text.trim(), environment);
      logAudit({
        ts: Date.now(),
        task: 'brief-intake',
        hash: '-',
        latencyMs: Date.now() - t0,
        repairs: outcome.repairs,
        verdict: outcome.ok ? 'ok' : (outcome.reason as never) ?? 'network',
      });
      setLoading(false);
      if (outcome.ok && outcome.brief) {
        runAutoDesign(outcome.brief);
      } else {
        // Backend AI unavailable → Tier 1 from intention alone.
        setDegraded(true);
        runAutoDesign({ environment, intention, preferences: {}, unparsed: [] });
      }
    } else {
      const brief: DesignBrief = { environment, intention, preferences: {}, unparsed: [] };
      runAutoDesign(brief);
    }
    navigate({ to: PATHS.autodesign });
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-ink/10" />
        <span className="text-xs uppercase tracking-wide text-ink/40">or let us design it</span>
        <div className="h-px flex-1 bg-ink/10" />
      </div>

      {aiEnabled && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="e.g. a low-effort wildlife pond that attracts frogs and dragonflies, looks a bit wild"
          className="w-full resize-none rounded-xl border border-ink/15 bg-white/60 px-4 py-3 text-sm outline-none focus:border-water-dark"
        />
      )}

      <div className="mt-3 flex items-center justify-center gap-3">
        <Button onClick={handleDesign} disabled={loading}>
          {loading ? 'Reading your brief…' : aiEnabled ? 'Design it for me ✨' : 'Suggest a design'}
        </Button>
        <Button variant="ghost" onClick={goNext}>
          Browse wildlife →
        </Button>
      </div>
      {degraded && (
        <div className="mt-2 flex justify-center">
          <OfflinePill reason="AI offline — designing from your intention" />
        </div>
      )}
    </div>
  );
}
