import Anthropic from '@anthropic-ai/sdk';
import { env, hasAi } from '../env';

/**
 * Anthropic client (§2.1, §3.3): server-side ONLY. The key lives in env (Fly
 * secret) and never reaches the browser — this is the central reason the backend
 * exists. Null when no key is configured so AI endpoints can 503 gracefully.
 */
let _client: Anthropic | null = null;

export function getAnthropic(): Anthropic | null {
  if (!hasAi) return null;
  if (_client) return _client;
  _client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY! });
  return _client;
}

export const MODEL = env.AI_MODEL;
