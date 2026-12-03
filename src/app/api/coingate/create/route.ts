import { NextResponse } from 'next/server'
import { getOrderById } from '@/lib/orders'
import { isCoingateConfigured } from '@/lib/coingate/config'
import { normalizePayCurrency } from '@/lib/coingate/assets'
import { generateCallbackToken } from '@/lib/coingate/callback-token'
import { buildCoingateCreateOrderPayload } from '@/lib/coingate/order-payload'
import { coingateCreateOrder, CoingateApiError } from '@/lib/coingate/client'
import { resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { logger } from '@/lib/logger'

const PAYABLE_STATUSES = new Set(['payment_pending', 'pending', 'created'])

type CreateBody = {
  orderId?: string
  payCurrency?: string
}

export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Adatbázis nincs konfigurálva.' }, { status: 503 })
  }
  if (!isCoingateConfigured()) {
    return NextResponse.json({ error: 'CoinGate nincs konfigurálva.' }, { status: 501 })
  }

  let body: CreateBody
  try {
    body = (await request.json()) as CreateBody
  } catch {
    return NextResponse.json({ error: 'Érvénytelen JSON.' }, { status: 400 })
  }

  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : ''
  if (!orderId) {
    return NextResponse.json({ error: 'Hiányzó orderId.' }, { status: 400 })
  }

  const payCurrency = normalizePayCurrency(body.payCurrency ?? '')
  if (!payCurrency) {
    return NextResponse.json(
      {
        error: 'Érvénytelen vagy nem engedélyezett payCurrency.',
        hint: 'Alap: SOL, ETH, USDC. BTC csak COINGATE_ENABLE_BTC=true mellett.',
      },
      { status: 400 }
    )
  }

  const order = await getOrderById(orderId)
  if (!order) {
    return NextResponse.json({ error: 'A rendelés nem található.' }, { status: 404 })
  }
  if (!PAYABLE_STATUSES.has(order.status)) {
    return NextResponse.json(
      { error: 'A rendelés nem fizethető ebben az állapotban.', status: order.status },
      { status: 409 }
    )
  }

  const appUrl = resolvePublicAppUrl()
  const { token, tokenHash } = generateCallbackToken()
  const callbackUrl = `${appUrl}/api/coingate/webhook`
  const successUrl = `${appUrl}/fizetes/siker?order=${encodeURIComponent(orderId)}`
  const cancelUrl = `${appUrl}/fizetes?order=${encodeURIComponent(orderId)}`

  const coingateBody = buildCoingateCreateOrderPayload({
    orderId,
    totalHuf: order.totalHuf,
    payCurrency,
    callbackUrl,
    cancelUrl,
    successUrl,
    callbackToken: token,
  })

  let cgOrder
  try {
    cgOrder = await coingateCreateOrder(coingateBody)
  } catch (err) {
    if (err instanceof CoingateApiError) {
      logger.error({ status: err.status, body: err.body }, 'CoinGate create order hiba')
      return NextResponse.json(
        { error: 'CoinGate rendelés létrehozása sikertelen.', detail: err.message },
        { status: 502 }
      )
    }
    throw err
  }

  const providerOrderId = String(cgOrder.id)
  const payAmount =
    cgOrder.pay_amount != null && String(cgOrder.pay_amount).trim() !== ''
      ? new Prisma.Decimal(String(cgOrder.pay_amount))
      : null

  const record = await prisma.cryptoPayment.create({
    data: {
      orderId,
      providerOrderId,
      status: (cgOrder.status ?? 'new').toLowerCase(),
      priceAmountHuf: order.totalHuf,
      payCurrency,
      payAmount,
      paymentUrl: cgOrder.payment_url ?? null,
      callbackTokenHash: tokenHash,
      rawPayload: cgOrder as Prisma.InputJsonValue,
    },
  })

  return NextResponse.json({
    cryptoPaymentId: record.id,
    providerOrderId,
    status: record.status,
    paymentUrl: record.paymentUrl,
    payCurrency: record.payCurrency,
    priceAmountHuf: record.priceAmountHuf,
    receiveCurrency: record.receiveCurrency,
  })
}