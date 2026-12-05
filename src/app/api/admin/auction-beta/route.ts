import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { fetchAuctionBetaStats } from '@/lib/auction-beta-reset'
import { prisma, isDbConfigured } from '@/lib/prisma'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const stats = await fetchAuctionBetaStats()
  let feedback: Array<{
    id: string
    kind: string
    message: string
    status: string
    createdAt: string
    email: string | null
    screenshotUrl: string | null
  }> = []
  if (isDbConfigured()) {
    const rows = await prisma.auctionBetaFeedback.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        kind: true,
        message: true,
        status: true,
        createdAt: true,
        email: true,
        screenshotUrl: true,
      },
    })
    feedback = rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }))
  }

  return NextResponse.json({ stats, feedback })
}