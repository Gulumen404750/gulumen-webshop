import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { readEnv } from '@/lib/bootstrap-auth-env'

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

  const apiKey = readEnv('OPENAI_API_KEY')
  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'ai_not_configured',
        message: 'Szöveges AI javaslat nincs konfigurálva. Használd a fotóalapú „Termék felismerése AI-val” gombot, vagy írd meg manuálisan.',
      },
      { status: 503 }
    )
  }

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 400,
        messages: [
          {
            role: 'system',
            content:
              'Magyar aukciós hirdetés szövegíró vagy. Adj rövid címet és 2 bekezdéses leírást. Ne találj ki jogilag érzékeny állításokat.',
          },
          {
            role: 'user',
            content: `Kulcsszavak: ${parsed.data.keywords}. Állapot: ${parsed.data.condition ?? 'ismeretlen'}. JSON: {"title":"","description":""}`,
          },
        ],
      }),
    })
    const data = await res.json()
    const text = data.choices?.[0]?.message?.content ?? ''
    const match = text.match(/\{[\s\S]*\}/)
    if (match) {
      const parsedJson = JSON.parse(match[0]) as { title?: string; description?: string }
      return NextResponse.json({
        title: parsedJson.title ?? parsed.data.keywords.slice(0, 80),
        description: parsedJson.description ?? text,
        source: 'openai',
      })
    }
    return NextResponse.json({ title: parsed.data.keywords.slice(0, 80), description: text, source: 'openai_raw' })
  } catch {
    return NextResponse.json({ error: 'ai_failed' }, { status: 502 })
  }
}