import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getAuctionBetaResetConfirmPhrase } from '@/lib/auction-beta'
import { purgeAuctionBetaTestData } from '@/lib/auction-beta-reset'
import { prisma, isDbConfigured } from '@/lib/prisma'

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const expected = getAuctionBetaResetConfirmPhrase()
  if (!expected) {
    return NextResponse.json(
      { error: 'reset_not_configured', message: 'Állítsd be AUCTION_BETA_RESET_CONFIRM_PHRASE env-et.' },
      { status: 503 }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    confirmPhrase?: string
    backupAcknowledged?: boolean
  } | null

  if (!body?.backupAcknowledged) {
    return NextResponse.json({ error: 'backup_required' }, { status: 400 })
  }
  if (body.confirmPhrase?.trim() !== expected) {
    return NextResponse.json({ error: 'invalid_phrase' }, { status: 403 })
  }

  const counts = await purgeAuctionBetaTestData()
  await prisma.auctionBetaResetAudit.create({
    data: {
      adminUsername: gate.actor?.username ?? null,
      backupAck: true,
      counts,
    },
  })

  return NextResponse.json({ ok: true, counts })
}