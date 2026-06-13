import 'dotenv/config';
import { RAG } from '../../config';
import { CARE_CORPUS, type CareDoc } from './corpus';
import { embedTexts, embeddingsEnabled } from './embed';
import { getRepo } from '../../db/repo';
import { hasDb } from '../../env';
import { logger } from '../../lib/logger';

/**
 * RAG ingestion (§5.4): chunk (~300 tokens, overlap 50) → embed (Voyage) → store
 * in care_guide_chunks with the HNSW index. Re-run on corpus change:
 *   npm run rag:ingest --workspace server
 */

/** Word-approximate chunker (≈1.3 words/token) with overlap. */
function chunkDoc(doc: CareDoc): string[] {
  const words = doc.text.split(/\s+/);
  const size = Math.round(RAG.chunkTokens * 1.3);
  const overlap = Math.round(RAG.chunkOverlap * 1.3);
  const step = Math.max(1, size - overlap);
  if (words.length <= size) return [doc.text];
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += step) {
    chunks.push(words.slice(i, i + size).join(' '));
    if (i + size >= words.length) break;
  }
  return chunks;
}

export async function ingest(): Promise<void> {
  if (!hasDb) throw new Error('ingest requires DATABASE_URL');
  if (!embeddingsEnabled()) throw new Error('ingest requires VOYAGE_API_KEY');

  const rows: Array<{
    sourceId: string;
    title: string;
    url: string | null;
    chunk: string;
    embedding: number[];
  }> = [];

  for (const doc of CARE_CORPUS) {
    const chunks = chunkDoc(doc);
    const embeddings = await embedTexts(chunks, 'document');
    chunks.forEach((chunk, i) =>
      rows.push({ sourceId: doc.sourceId, title: doc.title, url: doc.url, chunk, embedding: embeddings[i]! }),
    );
    logger.info({ sourceId: doc.sourceId, chunks: chunks.length }, 'rag: embedded doc');
  }

  await getRepo().insertChunks(rows);
  logger.info({ total: rows.length }, 'rag: ingestion complete');
}

// Allow running directly: `tsx src/ai/rag/ingest.ts`
if (import.meta.url === `file://${process.argv[1]}`) {
  ingest()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, 'rag: ingestion failed');
      process.exit(1);
    });
}
