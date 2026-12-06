import { describe, expect, it } from 'vitest'
import { prisma, isDbConfigured } from '@/lib/prisma'
import {
  getApprovedStructuredFieldRulesText,
  ingestStructuredFieldLearning,
} from '@/lib/gulumen-ai/structured-field-learning'
import { recordAiTrainingConsent } from '@/lib/gulumen-ai/training-consent'
import { KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'

const collectionLive =
  process.env.GULUMEN_AI_TRAINING_COLLECTION_LIVE === '1' ||
  process.env.GULUMEN_AI_TRAINING_COLLECTION_LIVE === 'true'
const run = isDbConfigured() && process.env.INTEGRATION_AUCTION_TEST === '1' && collectionLive

describe.runIf(run)('structured field learning integration', () => {
  it('consenting user ingests; appendix visible; revoke archives', async () => {
    const email = `field-learn-${Date.now()}@qa-live-bid.lab`
    const user = await prisma.user.create({
      data: { email, name: 'Field Learn', passwordHash: 'x' },
    })
    await recordAiTrainingConsent({ userId: user.id, decision: 'grant' })

    const ai = {
      provider: 'test',
      title: 'x',
      brand: 'Ismeretlen',
      categoryNodeId: 'int-wrong',
    }
    const final = {
      title: 'x',
      brand: 'HigginsInt',
      categoryNodeId: 'int-bomber',
      materials: ['bőr'],
    }

    const noConsentUser = await prisma.user.create({
      data: { email: `no-cons-${Date.now()}@t`, name: 'No', passwordHash: 'x' },
    })
    const blocked = await ingestStructuredFieldLearning({
      userId: noConsentUser.id,
      aiSuggestion: ai,
      finalFields: final,
      imageFingerprint: 'int-fp-1',
    })
    expect(blocked.ingested).toBe(0)

    const out = await ingestStructuredFieldLearning({
      userId: user.id,
      aiSuggestion: ai,
      finalFields: final,
      imageFingerprint: 'int-fp-1',
    })
    expect(out.ingested).toBeGreaterThan(0)

    const appendix = await getApprovedStructuredFieldRulesText({
      brand: 'HigginsInt',
      categoryNodeId: 'int-bomber',
    })
    expect(appendix).toContain('HigginsInt')

    await recordAiTrainingConsent({ userId: user.id, decision: 'revoke' })
    const after = await getApprovedStructuredFieldRulesText({ brand: 'HigginsInt' })
    expect(after.includes('HigginsInt')).toBe(false)

    const archived = await prisma.gulumenAiKnowledgeEntry.count({
      where: { createdByUserId: user.id, status: KNOWLEDGE_STATUS.archived },
    })
    expect(archived).toBeGreaterThan(0)

    await prisma.gulumenAiKnowledgeChunk.deleteMany({
      where: { entry: { createdByUserId: user.id } },
    })
    await prisma.gulumenAiKnowledgeEntry.deleteMany({ where: { createdByUserId: user.id } })
    await prisma.gulumenAiTrainingConsentLog.deleteMany({ where: { userId: user.id } })
    await prisma.gulumenAiTrainingConsent.deleteMany({ where: { userId: user.id } })
    await prisma.user.deleteMany({ where: { id: { in: [user.id, noConsentUser.id] } } })
  })
})