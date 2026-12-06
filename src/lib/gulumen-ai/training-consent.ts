import { readEnv } from '@/lib/bootstrap-auth-env'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { KNOWLEDGE_KIND, KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'

/** Ügyvédi ellenőrzésre váró szabályzat – lényegi változáskor növeld és kérj új hozzájárulást. */
export const AI_TRAINING_POLICY_VERSION = '2026-12-draft-1'

export const AI_TRAINING_CONSENT_STATUS = {
  granted: 'granted',
  declined: 'declined',
  revoked: 'revoked',
} as const

export const AI_TRAINING_PERMITTED_PURPOSES = [
  'improve_gulumen_ai_vision',
  'improve_product_understanding',
  'internal_knowledge_base',
  'future_on_premise_model_training',
] as const

export type AiTrainingConsentStatus =
  (typeof AI_TRAINING_CONSENT_STATUS)[keyof typeof AI_TRAINING_CONSENT_STATUS]

/** Admin azonnali leállító – felülírja az env user-gyűjtés kapcsolót (Setting.value === 'true'). */
export const AI_TRAINING_USER_COLLECTION_PAUSE_KEY = 'gulumen_ai_user_training_collection_paused'

/**
 * Tulajdonosi tanulás (katalógus, oktató dokumentumok, jóváhagyott platform anyag) – független a felhasználói hozzájárulástól.
 * Railway: `GULUMEN_AI_OWNED_LEARNING_LIVE=true`
 */
export function isGulumenOwnedLearningLive(): boolean {
  return readEnv('GULUMEN_AI_OWNED_LEARNING_LIVE') === 'true'
}

/** Felhasználói tanulási adatgyűjtés env kapcsoló – csak jogi jóváhagyás után true. */
export function isAiTrainingCollectionLive(): boolean {
  return readEnv('GULUMEN_AI_TRAINING_COLLECTION_LIVE') === 'true'
}

export async function isAiUserTrainingCollectionPaused(): Promise<boolean> {
  if (!isDbConfigured()) return false
  const row = await prisma.setting.findUnique({ where: { key: AI_TRAINING_USER_COLLECTION_PAUSE_KEY } })
  return row?.value === 'true'
}

/** Felhasználói tartalom gyűjtése: env true és admin nem állította le. */
export async function isAiUserTrainingCollectionActive(): Promise<boolean> {
  if (!isAiTrainingCollectionLive()) return false
  if (await isAiUserTrainingCollectionPaused()) return false
  return true
}

export async function setAiUserTrainingCollectionPaused(paused: boolean) {
  if (!isDbConfigured()) throw new Error('no_db')
  await prisma.setting.upsert({
    where: { key: AI_TRAINING_USER_COLLECTION_PAUSE_KEY },
    create: { key: AI_TRAINING_USER_COLLECTION_PAUSE_KEY, value: paused ? 'true' : 'false' },
    update: { value: paused ? 'true' : 'false' },
  })
}

export function buildConsentSnapshot(policyVersion: string) {
  return {
    policyVersion,
    purposes: [...AI_TRAINING_PERMITTED_PURPOSES],
    collectionLiveRequiresEnv: 'GULUMEN_AI_TRAINING_COLLECTION_LIVE=true',
    ownedLearningRequiresEnv: 'GULUMEN_AI_OWNED_LEARNING_LIVE=true',
    legalNotice: 'draft_pending_lawyer_review',
    dataCategories: [
      'product_photos',
      'product_attributes',
      'seller_corrections_to_ai',
      'listing_metadata',
    ],
    retention: 'while_account_active_and_consent_granted_unless_erasure_requested',
    processors: ['openai_api_when_configured', 'gulumen_hosting_postgres_cdn'],
  }
}

export async function getAiTrainingConsent(userId: string) {
  if (!isDbConfigured()) return null
  return prisma.gulumenAiTrainingConsent.findUnique({ where: { userId } })
}

/** Felugró ablak: még nem nyilatkozott, vagy elavult szabályzat (csak korábbi elfogadóknál). */
export async function userNeedsAiTrainingConsentPrompt(userId: string): Promise<boolean> {
  if (!isDbConfigured()) return false
  const row = await getAiTrainingConsent(userId)
  if (!row) return true
  if (row.status === AI_TRAINING_CONSENT_STATUS.declined) return false
  if (row.status === AI_TRAINING_CONSENT_STATUS.revoked) return false
  if (
    row.status === AI_TRAINING_CONSENT_STATUS.granted &&
    row.policyVersion !== AI_TRAINING_POLICY_VERSION
  ) {
    return true
  }
  return false
}

/** Tanulási adatállományba – csak explicit elfogadás + éles gyűjtés flag. */
export async function userMayContributeToAiTraining(userId: string | null | undefined): Promise<boolean> {
  if (!userId || !(await isAiUserTrainingCollectionActive())) return false
  const row = await getAiTrainingConsent(userId)
  if (!row) return false
  return (
    row.status === AI_TRAINING_CONSENT_STATUS.granted &&
    row.policyVersion === AI_TRAINING_POLICY_VERSION
  )
}

export async function recordAiTrainingConsent(input: {
  userId: string
  decision: 'grant' | 'decline' | 'revoke'
}) {
  if (!isDbConfigured()) throw new Error('no_db')
  const now = new Date()
  const snapshot = buildConsentSnapshot(AI_TRAINING_POLICY_VERSION)
  const purposes = [...AI_TRAINING_PERMITTED_PURPOSES]

  let status: AiTrainingConsentStatus
  let action: string
  const data: {
    status: string
    policyVersion: string
    permittedPurposes: string[]
    grantedAt?: Date | null
    declinedAt?: Date | null
    revokedAt?: Date | null
  } = {
    status: '',
    policyVersion: AI_TRAINING_POLICY_VERSION,
    permittedPurposes: purposes,
  }

  if (input.decision === 'grant') {
    status = AI_TRAINING_CONSENT_STATUS.granted
    action = 'grant'
    data.status = status
    data.grantedAt = now
    data.declinedAt = null
    data.revokedAt = null
  } else if (input.decision === 'decline') {
    status = AI_TRAINING_CONSENT_STATUS.declined
    action = 'decline'
    data.status = status
    data.declinedAt = now
    data.grantedAt = null
    data.revokedAt = null
    data.permittedPurposes = []
  } else {
    status = AI_TRAINING_CONSENT_STATUS.revoked
    action = 'revoke'
    data.status = status
    data.revokedAt = now
    data.grantedAt = null
    data.permittedPurposes = []
  }

  await prisma.gulumenAiTrainingConsent.upsert({
    where: { userId: input.userId },
    create: {
      userId: input.userId,
      ...data,
      permittedPurposes: data.permittedPurposes,
    },
    update: {
      ...data,
      permittedPurposes: data.permittedPurposes,
    },
  })

  await prisma.gulumenAiTrainingConsentLog.create({
    data: {
      userId: input.userId,
      action,
      policyVersion: AI_TRAINING_POLICY_VERSION,
      statusAfter: status,
      permittedPurposes: data.permittedPurposes,
      snapshot,
    },
  })

  if (input.decision === 'revoke') {
    await stopConsentBasedTrainingForUser(input.userId)
  }

  return { status, policyVersion: AI_TRAINING_POLICY_VERSION }
}

/** Visszavonás / törlési kérelem: ne maradjon tanulási jog nélküli aktív anyag. */
export async function stopConsentBasedTrainingForUser(userId: string) {
  if (!isDbConfigured()) return { entries: 0 }
  const toArchive = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      createdByUserId: userId,
      kind: { in: [KNOWLEDGE_KIND.visionExample, KNOWLEDGE_KIND.qaFix] },
      status: { in: [KNOWLEDGE_STATUS.pendingReview, KNOWLEDGE_STATUS.approved] },
    },
    select: { id: true },
  })
  if (toArchive.length > 0) {
    await prisma.gulumenAiKnowledgeChunk.deleteMany({
      where: { entryId: { in: toArchive.map((e) => e.id) } },
    })
  }
  const res = await prisma.gulumenAiKnowledgeEntry.updateMany({
    where: {
      createdByUserId: userId,
      kind: { in: [KNOWLEDGE_KIND.visionExample, KNOWLEDGE_KIND.qaFix] },
      status: { in: [KNOWLEDGE_STATUS.pendingReview, KNOWLEDGE_STATUS.approved] },
    },
    data: { status: KNOWLEDGE_STATUS.archived },
  })
  let images = 0
  try {
    const mod = '@' + '/lib/gulumen-ai/learning-image-store'
    const erasure = await import(/* @vite-ignore */ mod)
    if (typeof erasure.applyLearningDataErasureForUser === 'function') {
      const out = await erasure.applyLearningDataErasureForUser(userId)
      images = out.images
    }
  } catch {
    /* központi képtár modul opcionális */
  }
  return { entries: res.count, images }
}

async function countCentralLearningImages(): Promise<number> {
  try {
    const rows = await prisma.$queryRaw<{ c: bigint }[]>`
      SELECT COUNT(*)::bigint AS c FROM "GulumenAiLearningImage" WHERE "gdprErasedAt" IS NULL`
    return Number(rows[0]?.c ?? 0)
  } catch {
    return 0
  }
}

async function countLearningImagesWithGrantedUploaders(grantedSet: Set<string>): Promise<number> {
  try {
    const rows = await prisma.$queryRaw<{ uploaderUserId: string | null }[]>`
      SELECT "uploaderUserId" FROM "GulumenAiLearningImage"
      WHERE "gdprErasedAt" IS NULL AND "uploaderUserId" IS NOT NULL`
    return rows.filter((r) => r.uploaderUserId && grantedSet.has(r.uploaderUserId)).length
  } catch {
    return 0
  }
}

export async function getAdminAiTrainingConsentStats() {
  if (!isDbConfigured()) return null
  const [
    granted,
    declined,
    revoked,
    totalUsers,
    logs,
    learningEntries,
    imageRefs,
    approvedKnowledge,
    pendingKnowledge,
    catalogProducts,
    lastBackup,
    userPaused,
    snapshots7d,
    snapshots30d,
  ] = await Promise.all([
    prisma.gulumenAiTrainingConsent.count({ where: { status: AI_TRAINING_CONSENT_STATUS.granted } }),
    prisma.gulumenAiTrainingConsent.count({ where: { status: AI_TRAINING_CONSENT_STATUS.declined } }),
    prisma.gulumenAiTrainingConsent.count({ where: { status: AI_TRAINING_CONSENT_STATUS.revoked } }),
    prisma.gulumenAiTrainingConsent.count(),
    prisma.gulumenAiTrainingConsentLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.gulumenAiKnowledgeEntry.count({
      where: {
        kind: KNOWLEDGE_KIND.visionExample,
        status: { in: [KNOWLEDGE_STATUS.approved, KNOWLEDGE_STATUS.pendingReview] },
      },
    }),
    countCentralLearningImages(),
    prisma.gulumenAiKnowledgeEntry.count({ where: { status: KNOWLEDGE_STATUS.approved } }),
    prisma.gulumenAiKnowledgeEntry.count({ where: { status: KNOWLEDGE_STATUS.pendingReview } }),
    prisma.gulumenAiKnowledgeEntry.count({
      where: { kind: KNOWLEDGE_KIND.catalogProduct, status: KNOWLEDGE_STATUS.approved },
    }),
    prisma.gulumenAiBackupRun.findFirst({
      where: { status: 'success' },
      orderBy: { createdAt: 'desc' },
    }),
    isAiUserTrainingCollectionPaused(),
    prisma.gulumenAiKnowledgeEntry.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } },
    }),
    prisma.gulumenAiKnowledgeEntry.count({
      where: { createdAt: { gte: new Date(Date.now() - 30 * 86400_000) } },
    }),
  ])

  const responded = granted + declined + revoked
  const consentRate = responded > 0 ? granted / responded : null

  const grantedUserIds = await prisma.gulumenAiTrainingConsent.findMany({
    where: { status: AI_TRAINING_CONSENT_STATUS.granted },
    select: { userId: true },
  })
  const grantedSet = new Set(grantedUserIds.map((r) => r.userId))

  const learningImagesWithConsent = await countLearningImagesWithGrantedUploaders(grantedSet)

  const userCollectionEnv = isAiTrainingCollectionLive()
  const userCollectionEffective = userCollectionEnv && !userPaused

  return {
    policyVersion: AI_TRAINING_POLICY_VERSION,
    legalNotice: buildConsentSnapshot(AI_TRAINING_POLICY_VERSION).legalNotice,
    ownedLearningLive: isGulumenOwnedLearningLive(),
    userCollectionEnvLive: userCollectionEnv,
    userCollectionPaused: userPaused,
    userCollectionEffective,
    collectionLive: userCollectionEffective,
    granted,
    declined,
    revoked,
    totalDeclared: totalUsers,
    consentRate,
    learningExampleEntries: learningEntries,
    centralLearningImagesTotal: imageRefs,
    centralLearningImagesConsentGranted: learningImagesWithConsent,
    approvedKnowledgeEntries: approvedKnowledge,
    pendingKnowledgeEntries: pendingKnowledge,
    catalogKnowledgeProducts: catalogProducts,
    knowledgeGrowth7d: snapshots7d,
    knowledgeGrowth30d: snapshots30d,
    lastSuccessfulBackupAt: lastBackup?.createdAt?.toISOString() ?? null,
    lastSuccessfulBackupKind: lastBackup?.kind ?? null,
    recentLogs: logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  }
}