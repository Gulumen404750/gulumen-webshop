import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'

type RouteParams = { params: { orderId: string } }

/** Rendelés legutóbbi CoinGate kriptó fizetési állapota (nyilvános, order id alapján). */
export async function GET(_request: Request, { params }: RouteParams) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Adatbázis nincs konfigurálva.' }, { status: 503 })
  }

  const orderId = params.orderId?.trim()
  if (!orderId) {
    return NextResponse.json({ error: 'Hiányzó orderId.' }, { status: 400 })
  }

  const payments = await prisma.cryptoPayment.findMany({
    where: { orderId },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: {
      id: true,
      provider: true,
      providerOrderId: true,
      status: true,
      priceAmountHuf: true,
      priceCurrency: true,
      payCurrency: true,
      payAmount: true,
      receiveCurrency: true,
      paymentUrl: true,
      txHash: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  const latest = payments[0] ?? null

  return NextResponse.json({
    orderId,
    latest,
    payments,
  })
}