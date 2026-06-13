import type {
  DesignBrief,
  EcosystemConfig,
  RecommendationSet,
  Citation,
  AIStreamEvent,
} from '@ecotank/shared';
import { BASE, authHeaders } from '@/lib/api';

/**
 * Client AI layer (spec §5). ALL model access goes through the backend proxy —
 * there is no key or Anthropic SDK in the browser (the v2.0 thesis). Every call
 * degrades gracefully: a 503/timeout/parse failure resolves to a null/empty
 * result so the deterministic Tier-1 path stays fully functional.
 */

export interface BriefOutcome {
  ok: boolean;
  brief: DesignBrief | null;
  repairs: number;
  reason?: string;
}

/** F2 — brief intake. Returns a grounded DesignBrief, or ok:false to fall back. */
export async function parseBrief(text: string, environment: 'pond' | 'tank'): Promise<BriefOutcome> {
  try {
    const res = await fetch(`${BASE}/api/ai/brief`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ text, environment }),
    });
    if (!res.ok) {
      const reason = res.status === 503 ? 'disabled' : res.status === 429 ? 'rate-capped' : 'network';
      return { ok: false, brief: null, repairs: 0, reason };
    }
    const data = (await res.json()) as { brief: DesignBrief; repairs: number };
    return { ok: true, brief: data.brief, repairs: data.repairs };
  } catch {
    return { ok: false, brief: null, repairs: 0, reason: 'network' };
  }
}

export interface StreamHandlers {
  onStatus?: (status: 'thinking' | 'retrieving' | 'streaming') => void;
  onToken?: (text: string) => void;
  onCitations?: (citations: Citation[]) => void;
  onWhatIf?: (w: { deltaDescription: string; fitnessBefore: number; fitnessAfter: number; conflicts: number }) => void;
  onDone?: (requestHash: string) => void;
  onError?: (reason: string) => void;
}

/** Parse an SSE response body of AIStreamEvent objects, dispatching to handlers. */
async function consumeSse(res: Response, h: StreamHandlers, signal?: AbortSignal): Promise<void> {
  if (!res.ok || !res.body) {
    h.onError?.(res.status === 503 ? 'disabled' : res.status === 429 ? 'rate-capped' : 'network');
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (!signal?.aborted) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';
    for (const frame of frames) {
      const line = frame.split('\n').find((l) => l.startsWith('data: '));
      if (!line) continue;
      let ev: AIStreamEvent;
      try {
        ev = JSON.parse(line.slice(6)) as AIStreamEvent;
      } catch {
        continue;
      }
      switch (ev.type) {
        case 'status':
          h.onStatus?.(ev.status);
          break;
        case 'token':
          h.onToken?.(ev.text);
          break;
        case 'citations':
          h.onCitations?.(ev.citations);
          break;
        case 'whatif':
          h.onWhatIf?.(ev);
          break;
        case 'done':
          h.onDone?.(ev.requestHash);
          break;
        case 'error':
          h.onError?.(ev.reason);
          break;
      }
    }
  }
}

/** F3 — streamed narration of a recommendation group. */
export async function streamNarrate(
  body: { config: EcosystemConfig; recommendations: RecommendationSet; group: string },
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  try {
    const res = await fetch(`${BASE}/api/ai/narrate`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      signal,
    });
    await consumeSse(res, handlers, signal);
  } catch {
    handlers.onError?.('network');
  }
}

/** F4 — streamed Ecologist answer (RAG + run_what_if). */
export async function streamEcologist(
  body: {
    config: EcosystemConfig;
    question: string;
    simDays?: number;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  },
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  try {
    const res = await fetch(`${BASE}/api/ai/ecologist`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      signal,
    });
    await consumeSse(res, handlers, signal);
  } catch {
    handlers.onError?.('network');
  }
}
