import type { GulumenAiConfig } from '@/lib/gulumen-ai/types'
import type { OpenAiUsage } from '@/lib/gulumen-ai/types'

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions'

export type OpenAiChatResult =
  | {
      ok: true
      text: string
      model: string
      usage?: OpenAiUsage
    }
  | { ok: false; error: string; status?: number }

export async function gulumenOpenAiChatCompletion(params: {
  config: GulumenAiConfig
  model: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string | unknown[] }>
  maxTokens?: number
  temperature?: number
}): Promise<OpenAiChatResult> {
  const key = params.config.openaiApiKey
  if (!key) return { ok: false, error: 'openai_not_configured' }

  try {
    const res = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: params.model,
        messages: params.messages,
        max_tokens: params.maxTokens ?? 800,
        temperature: params.temperature ?? 0.2,
      }),
    })
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[]
      usage?: OpenAiUsage
      error?: { message?: string }
    }
    if (!res.ok) {
      return {
        ok: false,
        error: data.error?.message ?? `openai_http_${res.status}`,
        status: res.status,
      }
    }
    const text = data.choices?.[0]?.message?.content?.trim() ?? ''
    if (!text) return { ok: false, error: 'openai_empty_response', status: res.status }
    return { ok: true, text, model: params.model, usage: data.usage }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'openai_failed' }
  }
}

/** Multimodális JSON válasz – ugyanaz az OPENAI kulcs, mint a shop chat. */
export async function gulumenOpenAiVisionJson(params: {
  config: GulumenAiConfig
  prompt: string
  imageUrls: string[]
  maxTokens?: number
}): Promise<
  | { ok: true; json: Record<string, unknown>; model: string; usage?: OpenAiUsage }
  | { ok: false; error: string }
> {
  const content: Array<{ type: string; text?: string; image_url?: { url: string; detail?: string } }> = [
    { type: 'text', text: params.prompt },
    ...params.imageUrls.map((url) => ({
      type: 'image_url',
      image_url: { url, detail: 'auto' as const },
    })),
  ]

  const result = await gulumenOpenAiChatCompletion({
    config: params.config,
    model: params.config.visionModel,
    messages: [{ role: 'user', content }],
    maxTokens: params.maxTokens ?? 900,
    temperature: 0.2,
  })
  if (!result.ok) return result
  const match = result.text.match(/\{[\s\S]*\}/)
  if (!match) return { ok: false, error: 'vision_json_parse_failed' }
  try {
    const json = JSON.parse(match[0]) as Record<string, unknown>
    return { ok: true, json, model: result.model, usage: result.usage }
  } catch {
    return { ok: false, error: 'vision_json_invalid' }
  }
}