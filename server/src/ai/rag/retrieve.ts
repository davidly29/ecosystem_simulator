import type { Citation } from '@ecotank/shared';
import { RAG } from '../../config';
import { getRepo, type RetrievedChunk } from '../../db/repo';
import { embeddingsEnabled, embedQuery } from './embed';
import { logger } from '../../lib/logger';

/**
 * Retrieval for the Ecologist (§5.4): embed the question (+ optional snapshot
 * context), cosine top-k from pgvector, drop below the similarity floor. Returns
 * grounded chunks + numbered citations; empty when nothing clears the floor →
 * the model is told to say it has no grounded answer (no confabulation).
 */
export interface Retrieval {
  chunks: RetrievedChunk[];
  citations: Citation[];
  contextBlock: string;
}

export async function retrieve(question: string, contextHint = ''): Promise<Retrieval> {
  if (!embeddingsEnabled()) return empty();
  let chunks: RetrievedChunk[] = [];
  try {
    const embedding = await embedQuery(`${question}\n${contextHint}`.trim());
    chunks = await getRepo().searchChunks(embedding, RAG.topK, RAG.similarityFloor);
  } catch (err) {
    logger.error({ err }, 'rag: retrieval failed');
    return empty();
  }

  const citations: Citation[] = chunks.map((c, i) => ({
    n: i + 1,
    sourceId: c.sourceId,
    title: c.title,
    url: c.url,
    snippet: c.chunk.slice(0, 160),
  }));
  const contextBlock = chunks.length
    ? chunks.map((c, i) => `[${i + 1}] (${c.sourceId}) ${c.chunk}`).join('\n\n')
    : '';
  return { chunks, citations, contextBlock };
}

function empty(): Retrieval {
  return { chunks: [], citations: [], contextBlock: '' };
}
