import type { FastifyInstance } from 'fastify';
import {
  BriefRequestSchema,
  NarrateRequestSchema,
  EcologistRequestSchema,
  buildRecommendations,
  ecosystemSnapshot,
} from '@ecotank/shared';
import { requireDevice, deviceIdOf } from '../middleware/authz';
import { rateLimitFeature } from '../middleware/rateLimit';
import { getAnthropic, MODEL } from '../ai/client';
import { MAX_TOKENS, TEMPERATURE } from '../config';
import { recordUsage } from '../ai/cost';
import { parseBrief } from '../ai/prompts/briefIntake';
import { buildNarratePrompt } from '../ai/prompts/narrate';
import { buildEcologistSystem, RUN_WHAT_IF_TOOL } from '../ai/prompts/ecologist';
import { evaluateWhatIf, type Delta } from '../ai/whatif';
import { retrieve } from '../ai/rag/retrieve';
import { sanitizeText, asUserData } from '../middleware/sanitize';
import { startSse, sendEvent, endSse } from '../lib/sse';
import { requestHash } from '../lib/hash';
import { logger } from '../lib/logger';

/**
 * AI proxy (§5.2, §3.3): the ONLY path to the model; the key lives server-side.
 * Every call is grounded, validated, cost-recorded, and rate-limited. With no
 * key configured, endpoints 503 → the client degrades to deterministic Tier-1.
 */
export async function aiRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireDevice);

  // ── F2: brief intake (JSON, forced tool-use) ──
  app.post('/api/ai/brief', { preHandler: rateLimitFeature('brief-intake') }, async (req, reply) => {
    const anthropic = getAnthropic();
    if (!anthropic) return reply.code(503).send({ error: 'AI disabled', reason: 'no-key' });
    const parsed = BriefRequestSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid request' });

    const env = parsed.data.environment ?? 'pond';
    const text = sanitizeText(parsed.data.text);
    const t0 = Date.now();
    try {
      const out = await parseBrief(anthropic, text, env);
      recordUsage(deviceIdOf(req), 'brief-intake', { ...out.usage, latencyMs: Date.now() - t0 });
      return reply.send({ brief: out.brief, repairs: out.repairs });
    } catch (err) {
      logger.error({ err }, 'ai/brief failed');
      return reply.code(502).send({ error: 'AI error', reason: 'network' });
    }
  });

  // ── F3: narration (SSE stream) ──
  app.post('/api/ai/narrate', { preHandler: rateLimitFeature('narrate') }, async (req, reply) => {
    const anthropic = getAnthropic();
    if (!anthropic) return reply.code(503).send({ error: 'AI disabled', reason: 'no-key' });
    const parsed = NarrateRequestSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid request' });

    const { config, recommendations, group } = parsed.data;
    const { system, user } = buildNarratePrompt(config, recommendations, group);
    const hash = requestHash('narrate', group, JSON.stringify(config.selectedWildlife));

    startSse(reply);
    sendEvent(reply, { type: 'status', status: 'streaming' });
    const t0 = Date.now();
    try {
      const stream = anthropic.messages.stream({
        model: MODEL,
        max_tokens: MAX_TOKENS.narrate!,
        temperature: TEMPERATURE.narrate!,
        system,
        messages: [{ role: 'user', content: user }],
      });
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
          sendEvent(reply, { type: 'token', text: ev.delta.text });
        }
      }
      const final = await stream.finalMessage();
      recordUsage(deviceIdOf(req), 'narrate', {
        inputTokens: final.usage.input_tokens,
        outputTokens: final.usage.output_tokens,
        latencyMs: Date.now() - t0,
      });
      sendEvent(reply, { type: 'done', requestHash: hash });
    } catch (err) {
      logger.error({ err }, 'ai/narrate failed');
      sendEvent(reply, { type: 'error', reason: 'network' });
    }
    endSse(reply);
  });

  // ── F4: Ask the Ecologist (SSE stream + RAG + run_what_if) ──
  app.post('/api/ai/ecologist', { preHandler: rateLimitFeature('ecologist') }, async (req, reply) => {
    const anthropic = getAnthropic();
    if (!anthropic) return reply.code(503).send({ error: 'AI disabled', reason: 'no-key' });
    const parsed = EcologistRequestSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid request' });

    const { config, question, simDays, history } = parsed.data;
    const cleanQ = sanitizeText(question, 1000);
    const rec = buildRecommendations(config);
    const snapshot = ecosystemSnapshot(config, simDays ?? 0);

    startSse(reply);
    sendEvent(reply, { type: 'status', status: 'retrieving' });
    const retrieval = await retrieve(cleanQ, `${config.environment} ${config.intention}`);

    const system = buildEcologistSystem({ config, rec, snapshot, ragContext: retrieval.contextBlock });
    const hash = requestHash('ecologist', cleanQ, JSON.stringify(config.selectedWildlife));
    const t0 = Date.now();
    let inputTokens = 0;
    let outputTokens = 0;

    try {
      const messages: Array<{ role: 'user' | 'assistant'; content: unknown }> = [
        ...history.slice(-6).map((h) => ({ role: h.role, content: h.text })),
        { role: 'user' as const, content: asUserData('question', cleanQ) },
      ];

      sendEvent(reply, { type: 'status', status: 'thinking' });
      // Phase 1: detect a what-if tool call (non-streaming, fast).
      const first = await anthropic.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS.ecologist!,
        temperature: TEMPERATURE.ecologist!,
        system,
        tools: [RUN_WHAT_IF_TOOL],
        messages: messages as never,
      });
      inputTokens += first.usage.input_tokens;
      outputTokens += first.usage.output_tokens;

      const toolUse = first.content.find((b) => b.type === 'tool_use');
      if (retrieval.citations.length) sendEvent(reply, { type: 'citations', citations: retrieval.citations });

      if (toolUse && toolUse.type === 'tool_use' && toolUse.name === 'run_what_if') {
        const evalResult = evaluateWhatIf(config, toolUse.input as Delta);
        sendEvent(reply, {
          type: 'whatif',
          deltaDescription: evalResult.deltaDescription,
          fitnessBefore: evalResult.fitnessBefore,
          fitnessAfter: evalResult.fitnessAfter,
          conflicts: evalResult.resultingConflicts.length,
        });
        messages.push({ role: 'assistant', content: first.content });
        messages.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: JSON.stringify({
                delta: evalResult.deltaDescription,
                conflicts: evalResult.resultingConflicts.map((c) => c.message),
                fitnessBefore: evalResult.fitnessBefore,
                fitnessAfter: evalResult.fitnessAfter,
              }),
            },
          ],
        });
        // Phase 2: stream the model's prose answer over the engine result.
        sendEvent(reply, { type: 'status', status: 'streaming' });
        const stream = anthropic.messages.stream({
          model: MODEL,
          max_tokens: MAX_TOKENS.ecologist!,
          temperature: TEMPERATURE.ecologist!,
          system,
          messages: messages as never,
        });
        for await (const ev of stream) {
          if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
            sendEvent(reply, { type: 'token', text: ev.delta.text });
          }
        }
        const final = await stream.finalMessage();
        inputTokens += final.usage.input_tokens;
        outputTokens += final.usage.output_tokens;
      } else {
        // Plain answer already produced — emit it as tokens for a streamed feel.
        const text = first.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
        sendEvent(reply, { type: 'status', status: 'streaming' });
        for (const piece of text.match(/.{1,16}/g) ?? []) sendEvent(reply, { type: 'token', text: piece });
      }

      recordUsage(deviceIdOf(req), 'ecologist', { inputTokens, outputTokens, latencyMs: Date.now() - t0 });
      sendEvent(reply, { type: 'done', requestHash: hash });
    } catch (err) {
      logger.error({ err }, 'ai/ecologist failed');
      sendEvent(reply, { type: 'error', reason: 'network' });
    }
    endSse(reply);
  });
}
