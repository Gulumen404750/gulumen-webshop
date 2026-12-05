import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  AI_TRAINING_POLICY_VERSION,
  buildConsentSnapshot,
  isAiTrainingCollectionLive,
  isGulumenOwnedLearningLive,
  userNeedsAiTrainingConsentPrompt,
} from '@/lib/gulumen-ai/training-consent'

vi.mock('@/lib/bootstrap-auth-env', () => ({
  readEnv: (key: string) => {
    if (key === 'GULUMEN_AI_TRAINING_COLLECTION_LIVE') return 'false'
    if (key === 'GULUMEN_AI_OWNED_LEARNING_LIVE') return 'true'
    return undefined
  },
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: vi.fn(),
  prisma: {},
}))

describe('training-consent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('user collection env is off by default in mock', () => {
    expect(isAiTrainingCollectionLive()).toBe(false)
  })

  it('owned learning can be on independently', () => {
    expect(isGulumenOwnedLearningLive()).toBe(true)
  })

  it('snapshot includes policy version and purposes', () => {
    const s = buildConsentSnapshot(AI_TRAINING_POLICY_VERSION)
    expect(s.policyVersion).toBe(AI_TRAINING_POLICY_VERSION)
    expect(s.legalNotice).toBe('draft_pending_lawyer_review')
    expect(Array.isArray(s.purposes)).toBe(true)
  })

  it('does not prompt for consent when database is not configured (e.g. Playwright)', async () => {
    const { isDbConfigured } = await import('@/lib/prisma')
    vi.mocked(isDbConfigured).mockReturnValue(false)
    await expect(userNeedsAiTrainingConsentPrompt('user-1')).resolves.toBe(false)
  })
})