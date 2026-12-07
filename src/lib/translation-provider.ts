import { readEnv } from '@/lib/bootstrap-auth-env'

export type TranslationLocale = 'hu' | 'en' | 'de' | 'ro'

export type TranslateResult =
  | { ok: true; text: string; provider: string }
  | { ok: false; code: 'blocked' | 'error'; message: string }

/**
 * Automatikus fordítás – DEEPL_API_KEY vagy OPENAI_API_KEY (Railway Variables).
 * Kulcs nélkül: blocked (eredeti szöveg marad a listázáson).
 */
const AUCTION_LISTING_SYSTEM =
  'You translate marketplace listing text only. Do not add new claims or marketing fluff. Preserve brand names, model names, SKUs, sizes (S/M/L/42), and numeric values exactly. Return only the translated text without quotes.'

export async function translateText(params: {
  text: string
  sourceLocale: TranslationLocale
  targetLocale: TranslationLocale
  context?: 'auction_listing' | 'default'
}): Promise<TranslateResult> {
  if (!params.text.trim()) return { ok: true, text: params.text, provider: 'noop' }
  if (params.sourceLocale === params.targetLocale) {
    return { ok: true, text: params.text, provider: 'identity' }
  }

  const deepl = readEnv('DEEPL_API_KEY')
  if (deepl) {
    try {
      const res = await fetch('https://api-free.deepl.com/v2/translate', {
        method: 'POST',
        headers: { Authorization: `DeepL-Auth-Key ${deepl}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: [params.text],
          source_lang: params.sourceLocale.toUpperCase(),
          target_lang: params.targetLocale.toUpperCase(),
        }),
      })
      const data = (await res.json()) as { translations?: { text: string }[] }
      const out = data.translations?.[0]?.text
      if (out) return { ok: true, text: out, provider: 'deepl' }
    } catch (e) {
      return { ok: false, code: 'error', message: e instanceof Error ? e.message : 'deepl_failed' }
    }
  }

  const { getGulumenAiConfig, gulumenOpenAiChatCompletion, logGulumenAiRequest, estimateOpenAiCostUsd } =
    await import('@/lib/gulumen-ai')
  const config = await getGulumenAiConfig()
  if (config.openaiApiKey) {
    const started = Date.now()
    const result = await gulumenOpenAiChatCompletion({
      config,
      model: config.translationModel,
      temperature: 0.2,
      maxTokens: 1200,
      messages: [
        {
          role: 'system',
          content:
            params.context === 'auction_listing'
              ? AUCTION_LISTING_SYSTEM
              : 'You are a marketplace translator. Return only the translated text, no quotes.',
        },
        {
          role: 'user',
          content: `Translate from ${params.sourceLocale} to ${params.targetLocale}:\n${params.text}`,
        },
      ],
    })
  if (result.ok) {
      const pt = result.usage?.promptTokens ?? 0
      const ct = result.usage?.completionTokens ?? 0
      void logGulumenAiRequest({
        feature: 'translation',
        success: true,
        provider: 'openai',
        model: result.model,
        promptTokens: pt,
        completionTokens: ct,
        latencyMs: Date.now() - started,
        estimatedCostUsd: estimateOpenAiCostUsd(result.model, pt, ct),
      })
      return { ok: true, text: result.text, provider: 'gulumen_ai_openai' }
    }
    void logGulumenAiRequest({
      feature: 'translation',
      success: false,
      provider: 'openai',
      model: config.translationModel,
      latencyMs: Date.now() - started,
      errorCode: result.error,
    })
  }

  return { ok: false, code: 'blocked', message: 'translation_provider_not_configured' }
}