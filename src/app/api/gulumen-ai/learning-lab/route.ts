import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { isGulumenAiLearningLabEnabled } from '@/lib/gulumen-ai/learning-lab-guard'
import {
  LEARNING_LAB_SCENARIOS,
  type LabScenarioId,
} from '@/lib/gulumen-ai/learning-lab-scenarios'
import { collectStructuredFieldSignals } from '@/lib/gulumen-ai/structured-field-learning'

export const dynamic = 'force-dynamic'

const OWN_MODEL_NOTE =
  'Nincs futtatható saját kép-értelmező vagy chatmodell a stackben – az összehasonlítás az OpenAI + jóváhagyott szabály appendix sebességére / lefedettségére korlátozódik; leválthatóság nem állított.'

export async function GET() {
  if (!isGulumenAiLearningLabEnabled()) {
    return NextResponse.json({ error: 'lab_disabled' }, { status: 404 })
  }
  const { isAiUserTrainingCollectionActive } = await import('@/lib/gulumen-ai/training-consent')
  const { STRUCTURED_FIELD_EXPORT_SCHEMA } = await import('@/lib/gulumen-ai/structured-field-learning')
  return NextResponse.json({
    ok: true,
    collectionLive: await isAiUserTrainingCollectionActive(),
    ownModelsAvailable: false,
    benchmarkNote: OWN_MODEL_NOTE,
    exportSchema: STRUCTURED_FIELD_EXPORT_SCHEMA,
    scenarios: Object.values(LEARNING_LAB_SCENARIOS).map((s) => ({
      id: s.id,
      label: s.labelHu,
    })),
  })
}

type PostBody = {
  action?: string
  scenario?: LabScenarioId
}

/** POST – csak próbalabor; éles gyűjtés továbbra is env-flaghez kötött. */
export async function POST(request: Request) {
  if (!isGulumenAiLearningLabEnabled()) {
    return NextResponse.json({ error: 'lab_disabled' }, { status: 404 })
  }
  const session = await getSession(request)
  const userId = session ? await resolveSessionUserId(session) : null
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: PostBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const action = body.action ?? 'preview_signals'
  const scenarioId = body.scenario ?? 'corrected'
  const scenario = LEARNING_LAB_SCENARIOS[scenarioId] ?? LEARNING_LAB_SCENARIOS.corrected

  if (action === 'preview_signals') {
    const signals = collectStructuredFieldSignals(scenario.ai, scenario.final)
    return NextResponse.json({
      ok: true,
      scenario: scenarioId,
      signals,
      learnsNoTitleOrDescription: !signals.some((s) => s.field === 'title'),
    })
  }

  if (action === 'ingest') {
    const { ingestStructuredFieldLearning } = await import('@/lib/gulumen-ai/structured-field-learning')
    const out = await ingestStructuredFieldLearning({
      userId,
      aiSuggestion: scenario.ai,
      finalFields: scenario.final,
      imageFingerprint: scenario.imageFingerprint,
    })
    return NextResponse.json({ ok: true, scenario: scenarioId, ...out })
  }

  if (action === 'appendix') {
    const { getApprovedStructuredFieldRulesText } = await import('@/lib/gulumen-ai/structured-field-learning')
    const text = await getApprovedStructuredFieldRulesText({
      brand: scenario.final.brand,
      categoryNodeId: scenario.final.categoryNodeId,
      imageFingerprint: scenario.imageFingerprint,
    })
    return NextResponse.json({
      ok: true,
      scenario: scenarioId,
      appendixChars: text.length,
      appendix: text,
      crossAccountReady: text.length > 0,
    })
  }

  if (action === 'export_structured') {
    const { exportApprovedStructuredFieldRules } = await import(
      '@/lib/gulumen-ai/structured-field-learning'
    )
    const payload = await exportApprovedStructuredFieldRules()
    return NextResponse.json({ ok: true, export: payload })
  }

  if (action === 'benchmark') {
    const { getApprovedStructuredFieldRulesText } = await import('@/lib/gulumen-ai/structured-field-learning')
    const t0 = performance.now()
    const withRules = await getApprovedStructuredFieldRulesText({
      brand: scenario.final.brand,
      categoryNodeId: scenario.final.categoryNodeId,
      imageFingerprint: scenario.imageFingerprint,
    })
    const visionRulesMs = Math.round(performance.now() - t0)

    const chatStart = performance.now()
    const { getApprovedKnowledgeForAssistant } = await import('@/lib/gulumen-ai/knowledge')
    await getApprovedKnowledgeForAssistant({ locale: 'hu', query: 'teszt termék ár' })
    const webshopKnowledgeMs = Math.round(performance.now() - chatStart)

    return NextResponse.json({
      ok: true,
      scenario: scenarioId,
      ownVisionModelRunnable: false,
      ownChatModelRunnable: false,
      openAiReplaceableClaimed: false,
      note: OWN_MODEL_NOTE,
      samplesNotPreloaded: 'Lab fixtúrák nem szerepelnek előre a tudástárban, ingest után mérhető az appendix.',
      metrics: {
        auctionVisionRulesAppendixMs: visionRulesMs,
        auctionVisionRulesChars: withRules.length,
        webshopApprovedKnowledgeFetchMs: webshopKnowledgeMs,
      },
    })
  }

  if (action === 'revoke') {
    const { recordAiTrainingConsent } = await import('@/lib/gulumen-ai/training-consent')
    await recordAiTrainingConsent({ userId, decision: 'revoke' })
    return NextResponse.json({ ok: true, revoked: true })
  }

  return NextResponse.json({ error: 'unknown_action' }, { status: 400 })
}