import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getGulumenAssistantChatSettings, runGulumenAssistantChat, OWNER_TRAINING_GUARD } from '@/lib/gulumen-ai/assistant'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: { message?: string; history?: unknown; saveToKnowledge?: boolean; saveTitle?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  if (!message) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const history = Array.isArray(body.history)
    ? body.history
        .filter((m) => m && typeof m === 'object' && 'role' in m && 'text' in m)
        .slice(-12)
        .map((m: { role: string; text: string }) => ({
          role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
          content: String(m.text).slice(0, 4000),
        }))
    : []

  const settings = await getGulumenAssistantChatSettings()
  const result = await runGulumenAssistantChat({
    locale: 'hu',
    settings,
    ragQuery: message,
    extraSystemBlocks: [OWNER_TRAINING_GUARD, 'Tulajdonosi oktatás: pontos, rövid, ellenőrizhető válaszok.'],
    messages: [...history, { role: 'user', content: message }],
    maxTokens: 700,
    temperature: 0.5,
  })

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 503 })

  let savedEntryId: string | undefined
  if (body.saveToKnowledge) {
    const entry = await createKnowledgeEntry({
      kind: KNOWLEDGE_KIND.instruction,
      status: KNOWLEDGE_STATUS.pendingReview,
      title: body.saveTitle?.trim() || 'Tulajdonosi oktatás',
      body: `Kérdés:\n${message}\n\nVálasz:\n${result.text}`,
      source: KNOWLEDGE_SOURCE.ownerTraining,
      createdByUserId: gate.actor.id,
      metadata: { scopes: ['global', 'chat', 'auction', 'vision'] },
    })
    savedEntryId = entry.id
  }

  return NextResponse.json({ text: result.text, savedEntryId })
}