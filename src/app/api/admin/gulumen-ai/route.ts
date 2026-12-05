import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getGulumenAiStats } from '@/lib/gulumen-ai/usage-log'
import { getGulumenAiConfig, GULUMEN_AI_SETTING_KEYS } from '@/lib/gulumen-ai/config'
import { prisma, isDbConfigured } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const config = await getGulumenAiConfig()
  const stats = await getGulumenAiStats()
  const stats24h = await getGulumenAiStats(new Date(Date.now() - 24 * 3600 * 1000))

  let recent: Array<{
    feature: string
    success: boolean
    provider: string
    model: string | null
    latencyMs: number | null
    createdAt: string
  }> = []
  if (isDbConfigured()) {
    const rows = await prisma.gulumenAiRequestLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: {
        feature: true,
        success: true,
        provider: true,
        model: true,
        latencyMs: true,
        createdAt: true,
      },
    })
    recent = rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }))
  }

  return NextResponse.json({
    configured: Boolean(config.openaiApiKey || (config.gulumenVisionApiUrl && config.gulumenVisionApiKey)),
    config: {
      visionModel: config.visionModel,
      chatModel: config.chatModel,
      auctionVisionDailyLimitPerUser: config.auctionVisionDailyLimitPerUser,
      hasOpenAiKey: Boolean(config.openaiApiKey),
      hasGulumenVision: Boolean(config.gulumenVisionApiUrl && config.gulumenVisionApiKey),
    },
    stats,
    stats24h,
    recent,
  })
}

export async function PATCH(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) return NextResponse.json({ error: 'no_db' }, { status: 503 })

  let body: { auctionVisionDailyLimitPerUser?: unknown; visionModel?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  if (body.auctionVisionDailyLimitPerUser != null) {
    const n = Number(body.auctionVisionDailyLimitPerUser)
    if (!Number.isFinite(n) || n < 1 || n > 500) {
      return NextResponse.json({ error: 'validation' }, { status: 400 })
    }
    await prisma.setting.upsert({
      where: { key: GULUMEN_AI_SETTING_KEYS.auctionVisionDailyLimitPerUser },
      create: { key: GULUMEN_AI_SETTING_KEYS.auctionVisionDailyLimitPerUser, value: String(Math.floor(n)) },
      update: { value: String(Math.floor(n)) },
    })
  }
  if (typeof body.visionModel === 'string' && body.visionModel.trim()) {
    await prisma.setting.upsert({
      where: { key: GULUMEN_AI_SETTING_KEYS.visionModel },
      create: { key: GULUMEN_AI_SETTING_KEYS.visionModel, value: body.visionModel.trim() },
      update: { value: body.visionModel.trim() },
    })
  }

  const config = await getGulumenAiConfig()
  return NextResponse.json({ ok: true, config })
}