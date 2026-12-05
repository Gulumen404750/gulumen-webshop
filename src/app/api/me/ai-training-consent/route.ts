import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { isDbConfigured } from '@/lib/prisma'
import {
  AI_TRAINING_POLICY_VERSION,
  AI_TRAINING_PERMITTED_PURPOSES,
  AI_TRAINING_CONSENT_STATUS,
  getAiTrainingConsent,
  isAiTrainingCollectionLive,
  isGulumenOwnedLearningLive,
  recordAiTrainingConsent,
  userNeedsAiTrainingConsentPrompt,
} from '@/lib/gulumen-ai/training-consent'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const row = await getAiTrainingConsent(userId)
  const needsPrompt = await userNeedsAiTrainingConsentPrompt(userId)

  return NextResponse.json({
    needsPrompt,
    policyVersion: AI_TRAINING_POLICY_VERSION,
    collectionLive: isAiTrainingCollectionLive(),
    ownedLearningLive: isGulumenOwnedLearningLive(),
    status: row?.status ?? null,
    grantedAt: row?.grantedAt?.toISOString() ?? null,
    declinedAt: row?.declinedAt?.toISOString() ?? null,
    revokedAt: row?.revokedAt?.toISOString() ?? null,
    permittedPurposes:
      row?.status === AI_TRAINING_CONSENT_STATUS.granted ? AI_TRAINING_PERMITTED_PURPOSES : [],
  })
}

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: { decision?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const decision = body.decision
  if (decision !== 'grant' && decision !== 'decline' && decision !== 'revoke') {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'db_unavailable' }, { status: 503 })
  }
  try {
    const result = await recordAiTrainingConsent({ userId, decision })
    return NextResponse.json({ ok: true, ...result })
  } catch {
    return NextResponse.json({ error: 'consent_save_failed' }, { status: 503 })
  }
}