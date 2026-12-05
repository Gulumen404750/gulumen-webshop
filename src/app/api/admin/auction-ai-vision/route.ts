import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getAuctionVisionStats } from '@/lib/auction-listing-vision'
import { prisma, isDbConfigured } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const stats = await getAuctionVisionStats()
  let recent: { createdAt: string; provider: string; imageCount: number; estimatedCostUsd: number | null }[] = []
  if (isDbConfigured()) {
    const rows = await prisma.auctionAiVisionLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { createdAt: true, provider: true, imageCount: true, estimatedCostUsd: true },
    })
    recent = rows.map((r) => ({
      createdAt: r.createdAt.toISOString(),
      provider: r.provider,
      imageCount: r.imageCount,
      estimatedCostUsd: r.estimatedCostUsd,
    }))
  }

  return NextResponse.json({ stats, recent })
}