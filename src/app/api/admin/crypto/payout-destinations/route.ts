import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import { Prisma } from '@prisma/client'

const bodySchema = z.object({
  asset: z.string().min(2).max(10),
  network: z.string().min(2).max(32),
  address: z.string().min(8).max(256),
  label: z.string().max(120).optional(),
  minPayoutAmount: z.string().optional(),
  markVerified: z.boolean().optional(),
})

export async function GET() {
  const gate = await requireAdminPermission('orders:read')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Adatbázis nincs konfigurálva.' }, { status: 503 })
  }
  const rows = await prisma.cryptoPayoutDestination.findMany({
    orderBy: [{ asset: 'asc' }, { network: 'asc' }],
  })
  return NextResponse.json({
    destinations: rows,
    notice:
      'Kiutalás nem automatizált – csak tárolt címek. Valódi CoinGate → Ledger átutalást külön engedély nélkül ne indíts.',
  })
}

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Adatbázis nincs konfigurálva.' }, { status: 503 })
  }
  let json: unknown
  try {
    json = await request.json()
  } catch {
    return NextResponse.json({ error: 'Érvénytelen JSON.' }, { status: 400 })
  }
  const parsed = bodySchema.safeParse(json)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 })
  }
  const { asset, network, address, label, minPayoutAmount, markVerified } = parsed.data
  const row = await prisma.cryptoPayoutDestination.upsert({
    where: {
      asset_network_address: {
        asset: asset.toUpperCase(),
        network,
        address: address.trim(),
      },
    },
    create: {
      asset: asset.toUpperCase(),
      network,
      address: address.trim(),
      label: label?.trim() || null,
      minPayoutAmount:
        minPayoutAmount && minPayoutAmount.trim() !== ''
          ? new Prisma.Decimal(minPayoutAmount)
          : null,
      verifiedAt: markVerified ? new Date() : null,
    },
    update: {
      label: label?.trim() || null,
      minPayoutAmount:
        minPayoutAmount && minPayoutAmount.trim() !== ''
          ? new Prisma.Decimal(minPayoutAmount)
          : null,
      verifiedAt: markVerified ? new Date() : undefined,
      active: true,
    },
  })
  return NextResponse.json({ destination: row })
}