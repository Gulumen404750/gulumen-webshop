import { readEnv } from '@/lib/bootstrap-auth-env'
import { prisma, isDbConfigured } from '@/lib/prisma'
import type { GulumenAiConfig } from '@/lib/gulumen-ai/types'

export const GULUMEN_AI_SETTING_KEYS = {
  auctionVisionDailyLimitPerUser: 'gulumenAi.auctionVisionDailyLimitPerUser',
  visionModel: 'gulumenAi.visionModel',
} as const

const DEFAULT_VISION_DAILY_LIMIT = 30

export function getGulumenAiConfigFromEnv(): GulumenAiConfig {
  return {
    openaiApiKey: readEnv('OPENAI_API_KEY') ?? null,
    visionModel: readEnv('GULUMEN_AI_VISION_MODEL') || readEnv('OPENAI_VISION_MODEL') || 'gpt-4o-mini',
    chatModel: readEnv('OPENAI_CHAT_MODEL') || 'gpt-4o-mini',
    translationModel: readEnv('OPENAI_TRANSLATION_MODEL') || 'gpt-4o-mini',
    auctionVisionDailyLimitPerUser: DEFAULT_VISION_DAILY_LIMIT,
    gulumenVisionApiUrl: readEnv('AUCTION_VISION_API_URL') ?? null,
    gulumenVisionApiKey: readEnv('AUCTION_VISION_API_KEY') ?? null,
  }
}

export async function getGulumenAiConfig(): Promise<GulumenAiConfig> {
  const base = getGulumenAiConfigFromEnv()
  if (!isDbConfigured()) return base

  const rows = await prisma.setting.findMany({
    where: {
      key: {
        in: [
          GULUMEN_AI_SETTING_KEYS.auctionVisionDailyLimitPerUser,
          GULUMEN_AI_SETTING_KEYS.visionModel,
        ],
      },
    },
  })
  const map = new Map(rows.map((r) => [r.key, r.value]))
  const limitRaw = map.get(GULUMEN_AI_SETTING_KEYS.auctionVisionDailyLimitPerUser)
  const limit = limitRaw ? parseInt(limitRaw, 10) : base.auctionVisionDailyLimitPerUser
  const visionModel = map.get(GULUMEN_AI_SETTING_KEYS.visionModel)?.trim()

  return {
    ...base,
    auctionVisionDailyLimitPerUser:
      Number.isFinite(limit) && limit > 0 ? Math.min(limit, 500) : DEFAULT_VISION_DAILY_LIMIT,
    visionModel: visionModel || base.visionModel,
  }
}

/** Egy meglévő OPENAI kulcs – shop chat / fordítás / aukció vision ugyanazon a fiókon. */
export function isGulumenAiConfigured(config: GulumenAiConfig = getGulumenAiConfigFromEnv()): boolean {
  return Boolean(config.openaiApiKey || (config.gulumenVisionApiUrl && config.gulumenVisionApiKey))
}