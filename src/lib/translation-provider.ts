import { readEnv } from '@/lib/bootstrap-auth-env'

export type TranslationLocale = 'hu' | 'en' | 'de' | 'ro'

export type TranslateResult =
  | { ok: true; text: string; provider: string }
  | { ok: false; code: 'blocked' | 'error'; message: string }

/**
 * Automatikus fordítás – DEEPL_API_KEY vagy OPENAI_API_KEY (Railway Variables).
 * Kulcs nélkül: blocked (eredeti szöveg marad a listázáson).
 */
export async function translateText(params: {
  text: string
  sourceLocale: TranslationLocale
  targetLocale: TranslationLocale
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

  const openai = readEnv('OPENAI_API_KEY')
  if (openai) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openai}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: readEnv('OPENAI_TRANSLATION_MODEL') || 'gpt-4o-mini',
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'You are a marketplace translator. Return only the translated text, no quotes.',
            },
            {
              role: 'user',
              content: `Translate from ${params.sourceLocale} to ${params.targetLocale}:\n${params.text}`,
            },
          ],
        }),
      })
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[]
      }
      const out = data.choices?.[0]?.message?.content?.trim()
      if (out) return { ok: true, text: out, provider: 'openai' }
    } catch (e) {
      return { ok: false, code: 'error', message: e instanceof Error ? e.message : 'openai_failed' }
    }
  }

  return { ok: false, code: 'blocked', message: 'translation_provider_not_configured' }
}