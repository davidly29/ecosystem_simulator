import type { FastifyReply } from 'fastify';
import type { AIStreamEvent } from '@ecotank/shared';

/**
 * Server-Sent Events helper for F3/F4 token streaming (§5.5). Fastify streaming
 * is first-class (§2.1). Each event is a typed `AIStreamEvent`.
 */
export function startSse(reply: FastifyReply): void {
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
}

export function sendEvent(reply: FastifyReply, event: AIStreamEvent): void {
  reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
}

export function endSse(reply: FastifyReply): void {
  reply.raw.end();
}
