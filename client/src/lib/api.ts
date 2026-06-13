import type {
  SessionResponse,
  DesignRecord,
  SaveDesignRequest,
  FeedbackRequest,
} from '@ecotank/shared';

/**
 * API client (spec §2.1). Talks to the Fastify backend; the device token (§2.4)
 * is held in memory and sent as a Bearer header (the HttpOnly cookie is the
 * durable copy). Everything degrades gracefully — a failed AI/persistence call
 * never blocks the deterministic core.
 */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

let deviceToken: string | null = null;

export async function initSession(): Promise<void> {
  try {
    const res = await fetch(`${BASE}/api/session`, { method: 'POST', credentials: 'include' });
    if (!res.ok) return;
    const data = (await res.json()) as SessionResponse;
    deviceToken = data.token;
  } catch {
    /* offline — saved designs simply unavailable this session */
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return deviceToken ? { Authorization: `Bearer ${deviceToken}`, ...extra } : extra;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: authHeaders(init.headers as Record<string, string>),
  });
  if (res.status === 401) {
    // Token expired — re-issue once and retry.
    await initSession();
    const retry = await fetch(`${BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: authHeaders(init.headers as Record<string, string>),
    });
    if (!retry.ok) throw new ApiError(retry.status, await retry.text());
    return (await retry.json()) as T;
  }
  if (!res.ok) throw new ApiError(res.status, await res.text());
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// ── Saved designs (§2.5) ──
export const designsApi = {
  list: () => apiFetch<{ designs: DesignRecord[] }>('/api/designs').then((r) => r.designs),
  get: (id: string) => apiFetch<{ design: DesignRecord }>(`/api/designs/${id}`).then((r) => r.design),
  save: (body: SaveDesignRequest) =>
    apiFetch<{ design: DesignRecord }>('/api/designs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then((r) => r.design),
  remove: (id: string) => apiFetch<void>(`/api/designs/${id}`, { method: 'DELETE' }),
};

// ── Feedback (§5.6) ──
export function sendFeedback(body: FeedbackRequest): Promise<void> {
  return apiFetch<void>('/api/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => undefined);
}

export { BASE, authHeaders };
