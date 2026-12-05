import { prisma, isDbConfigured } from '@/lib/prisma'
import {
  DEFAULT_FREE_SHIPPING_RULES,
  FREE_SHIPPING_RULES_SETTING_KEY,
  mergeFreeShippingRules,
  type FreeShippingRulesConfig,
} from '@/lib/shipping/free-shipping-settings'

let cached: FreeShippingRulesConfig | null = null
let cachedAt = 0
const CACHE_MS = 30_000

export async function getFreeShippingRulesFromDb(): Promise<FreeShippingRulesConfig> {
  if (cached && Date.now() - cachedAt < CACHE_MS) return cached
  if (!isDbConfigured()) {
    cached = DEFAULT_FREE_SHIPPING_RULES
    cachedAt = Date.now()
    return cached
  }
  const row = await prisma.setting.findUnique({ where: { key: FREE_SHIPPING_RULES_SETTING_KEY } })
  let parsed: unknown = null
  if (row?.value) {
    try {
      parsed = JSON.parse(row.value) as unknown
    } catch {
      parsed = null
    }
  }
  cached = mergeFreeShippingRules(parsed)
  cachedAt = Date.now()
  return cached
}

export async function saveFreeShippingRulesToDb(rules: FreeShippingRulesConfig) {
  if (!isDbConfigured()) throw new Error('no_db')
  const merged = mergeFreeShippingRules(rules)
  await prisma.setting.upsert({
    where: { key: FREE_SHIPPING_RULES_SETTING_KEY },
    create: { key: FREE_SHIPPING_RULES_SETTING_KEY, value: JSON.stringify(merged) },
    update: { value: JSON.stringify(merged) },
  })
  cached = merged
  cachedAt = Date.now()
  return merged
}

export function invalidateFreeShippingRulesCache() {
  cached = null
  cachedAt = 0
}