import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
const schema = z.object({
  keywords: z.string().min(2).max(500),
  condition: z.string().optional(),
})

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const { getGulumenAiConfig, gulumenOpenAiChatCompletion, isGulumenAiConfigured } = await import('@/lib/gulumen-ai')
  const config = await getGulumenAiConfig()
  if (!isGulumenAiConfigured(config)) {
    return NextResponse.json(
      {
        error: 'ai_not_configured',
        message: 'A GULUMEN AI nincs konfigurálva. Használd a fotóalapú „Termék felismerése AI-val” gombot, vagy írd meg manuálisan.',
      },
      { status: 503 }
    )
  }

  try {
    const result = await gulumenOpenAiChatCompletion({
      config,
      model: config.chatModel,
      maxTokens: 400,
      messages: [
        {
          role: 'system',
          content:
            'Magyar aukciós hirdetés szövegíró vagy. Adj rövid címet és 2 bekezdéses leírást. Ne találj ki jogilag érzékeny állításokat. Csak a megadott kulcsszavak alapján írj — ne találj ki más terméktípust.',
        },
        {
          role: 'user',
          content: `Kulcsszavak: ${parsed.data.keywords}. Állapot: ${parsed.data.condition ?? 'ismeretlen'}. JSON: {"title":"","description":""}`,
        },
      ],
    })
    if (!result.ok) return NextResponse.json({ error: 'ai_failed' }, { status: 502 })
    const match = result.text.match(/\{[\s\S]*\}/)
    if (match) {
      const parsedJson = JSON.parse(match[0]) as { title?: string; description?: string }
      return NextResponse.json({
        title: parsedJson.title ?? parsed.data.keywords.slice(0, 80),
        description: parsedJson.description ?? result.text,
        source: 'gulumen_ai',
      })
    }
    return NextResponse.json({ title: parsed.data.keywords.slice(0, 80), description: result.text, source: 'gulumen_ai_raw' })
  } catch {
    return NextResponse.json({ error: 'ai_failed' }, { status: 502 })
  }
}