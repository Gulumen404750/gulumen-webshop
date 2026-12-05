export type GulumenAiFeature =
  | 'shop_chat'
  | 'shop_voice'
  | 'translation'
  | 'auction_listing_vision'
  | 'auction_listing_copy'
  | 'admin_translate'

export type GulumenAiProvider = 'openai' | 'deepl' | 'gulumen_vision' | 'rule_fallback' | 'cache'

export type GulumenAiConfig = {
  openaiApiKey: string | null
  visionModel: string
  chatModel: string
  translationModel: string
  auctionVisionDailyLimitPerUser: number
  gulumenVisionApiUrl: string | null
  gulumenVisionApiKey: string | null
}

export type OpenAiUsage = {
  promptTokens?: number
  completionTokens?: number
  totalTokens?: number
}