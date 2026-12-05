import { readEnv } from '@/lib/bootstrap-auth-env'

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!
    na += a[i]! * a[i]!
    nb += b[i]! * b[i]!
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

/** Opcionális – ugyanaz az OPENAI kulcs; embedding csak indexeléskor / RAG kereséskor. */
export async function embedTextOpenAi(text: string): Promise<number[] | null> {
  const key = readEnv('OPENAI_API_KEY')
  if (!key || !text.trim()) return null
  const model = readEnv('GULUMEN_AI_EMBED_MODEL') || 'text-embedding-3-small'
  try {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        input: text.slice(0, 8000),
      }),
    })
    const data = (await res.json()) as { data?: { embedding?: number[] }[] }
    return data.data?.[0]?.embedding ?? null
  } catch {
    return null
  }
}