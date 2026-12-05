import { readEnv } from '@/lib/bootstrap-auth-env'

export type VisionSuggestResult =
  | {
      ok: true
      category?: string
      titleHint?: string
      brand?: string
      confidence?: number
      provider: string
    }
  | { ok: false; code: 'blocked' | 'error'; message: string }

/**
 * AI termékfelismerés – AUCTION_VISION_API_URL + AUCTION_VISION_API_KEY (Railway Variables).
 * Ha nincs konfigurálva: blocked (UI fallback kézi kitöltésre).
 */
export async function suggestProductFromImageUrl(imageUrl: string): Promise<VisionSuggestResult> {
  const base = readEnv('AUCTION_VISION_API_URL')
  const key = readEnv('AUCTION_VISION_API_KEY')
  if (!base || !key) {
    return { ok: false, code: 'blocked', message: 'auction_vision_not_configured' }
  }

  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/v1/classify`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ imageUrl }),
    })
    if (!res.ok) {
      return { ok: false, code: 'error', message: `vision_http_${res.status}` }
    }
    const data = (await res.json()) as {
      category?: string
      titleHint?: string
      brand?: string
      confidence?: number
    }
    return {
      ok: true,
      category: data.category,
      titleHint: data.titleHint,
      brand: data.brand,
      confidence: data.confidence,
      provider: 'auction_vision',
    }
  } catch (e) {
    return { ok: false, code: 'error', message: e instanceof Error ? e.message : 'vision_failed' }
  }
}