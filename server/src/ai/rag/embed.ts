import { env, hasEmbeddings } from '../../env';

/**
 * Embeddings for RAG (§5.4) via Voyage. Server-side only. If no key is set,
 * retrieval/ingestion are disabled and the Ecologist answers only engine-grounded
 * (what-if) questions — never ungrounded facts.
 */
const VOYAGE_ENDPOINT = 'https://api.voyageai.com/v1/embeddings';

export function embeddingsEnabled(): boolean {
  return hasEmbeddings;
}

export async function embedTexts(
  texts: string[],
  inputType: 'query' | 'document',
): Promise<number[][]> {
  if (!hasEmbeddings) throw new Error('embeddings disabled (no VOYAGE_API_KEY)');
  const res = await fetch(VOYAGE_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.VOYAGE_API_KEY}`,
    },
    body: JSON.stringify({ input: texts, model: env.EMBED_MODEL, input_type: inputType }),
  });
  if (!res.ok) throw new Error(`voyage embeddings failed: ${res.status}`);
  const json = (await res.json()) as { data: Array<{ embedding: number[] }> };
  return json.data.map((d) => d.embedding);
}

export async function embedQuery(text: string): Promise<number[]> {
  const [v] = await embedTexts([text], 'query');
  return v!;
}
