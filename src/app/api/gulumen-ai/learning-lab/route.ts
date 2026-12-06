import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { isGulumenAiLearningLabEnabled } from '@/lib/gulumen-ai/learning-lab-guard'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'

export const dynamic = 'force-dynamic'

const FIXTURE_AI: ListingVisionSuggestion = {
  provider: 'lab_fixture',
  title: 'Fekete dzseki',
  brand: 'Ismeretlen',
  colorIds: ['brown'],
  categoryNodeId: 'lab-cat-wrong',
}

const FIXTURE_FINAL: FinalListingAiFields = {
  title: 'Higgins női bomber M',
  brand: 'Higgins',
  size: 'M',
  colorIds: ['black'],
  materials: ['PU műbőr'],
  categoryNodeId: 'lab-cat-bomber',
  conditionId: 'very_good',
}

export async function GET() {
  if (!isGulumenAiLearningLabEnabled()) {
    return NextResponse.json({ error: 'lab_disabled' }, { status: 404 })
  }
  const { isAiUserTrainingCollectionActive } = await import('@/lib/gulumen-ai/training-consent')
  return NextResponse.json({
    ok: true,
    collectionLive: await isAiUserTrainingCollectionActive(),
    fixture: { ai: FIXTURE_AI, final: FIXTURE_FINAL },
  })
}

/** POST { action: ingest | revoke_check | appendix, userId implicit session } */
export async function POST(request: Request) {
  if (!isGulumenAiLearningLabEnabled()) {
    return NextResponse.json({ error: 'lab_disabled' }, { status: 404 })
  }
  const session = await getSession(request)
  const userId = session ? await resolveSessionUserId(session) : null
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: { action?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const action = body.action ?? 'ingest'

  if (action === 'ingest') {
    const { ingestStructuredFieldLearning } = await import('@/lib/gulumen-ai/structured-field-learning')
    const out = await ingestStructuredFieldLearning({
      userId,
      aiSuggestion: FIXTURE_AI,
      finalFields: FIXTURE_FINAL,
      imageFingerprint: 'lab-fp-higgins-demo',
    })
    return NextResponse.json({ ok: true, ...out })
  }

  if (action === 'appendix') {
    const { getApprovedStructuredFieldRulesText } = await import('@/lib/gulumen-ai/structured-field-learning')
    const text = await getApprovedStructuredFieldRulesText({
      brand: 'Higgins',
      categoryNodeId: 'lab-cat-bomber',
      imageFingerprint: 'lab-fp-higgins-demo',
    })
    return NextResponse.json({ ok: true, appendixChars: text.length, appendix: text })
  }

  if (action === 'revoke') {
    const { recordAiTrainingConsent } = await import('@/lib/gulumen-ai/training-consent')
    await recordAiTrainingConsent({ userId, decision: 'revoke' })
    return NextResponse.json({ ok: true, revoked: true })
  }

  return NextResponse.json({ error: 'unknown_action' }, { status: 400 })
}