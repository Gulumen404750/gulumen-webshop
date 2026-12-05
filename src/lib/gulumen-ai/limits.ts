import { prisma, isDbConfigured } from '@/lib/prisma'
import { getGulumenAiConfig } from '@/lib/gulumen-ai/config'
import type { GulumenAiFeature } from '@/lib/gulumen-ai/types'

export async function checkGulumenAiDailyLimit(
  feature: GulumenAiFeature,
  userId: string | null | undefined
): Promise<{ ok: true } | { ok: false; code: 'daily_limit'; limit: number }> {
  if (!userId || !isDbConfigured()) return { ok: true }
  if (feature !== 'auction_listing_vision') return { ok: true }

  const config = await getGulumenAiConfig()
  const limit = config.auctionVisionDailyLimitPerUser
  const start = new Date()
  start.setUTCHours(0, 0, 0, 0)

  const used = await prisma.gulumenAiRequestLog.count({
    where: {
      feature,
      userId,
      success: true,
      createdAt: { gte: start },
    },
  })
  if (used >= limit) return { ok: false, code: 'daily_limit', limit }
  return { ok: true }
}