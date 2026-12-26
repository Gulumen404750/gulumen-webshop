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
import {
  canCreateLiveCryptoPayment,
  canShowCryptoCheckoutUi,
  isCryptoDemoModeEnabled,
} from '@/lib/crypto-payments/feature'
import { estimateCryptoPayAmount } from '@/lib/crypto-payments/demo-quote'
import type { CryptoNetworkId } from '@/lib/crypto-payments/networks'

const PAYABLE_STATUSES = new Set(['payment_pending', 'pending', 'created'])

type CreateBody = {
  orderId?: string
  payCurrency?: string
  networkId?: CryptoNetworkId
}

export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Adatbázis nincs konfigurálva.' }, { status: 503 })
  }
  if (!canShowCryptoCheckoutUi()) {
    return NextResponse.json({ error: 'Kriptofizetés letiltva.', code: 'crypto_disabled' }, { status: 403 })
  }

  const live = canCreateLiveCryptoPayment()
  if (!live && !isCryptoDemoModeEnabled()) {
    return NextResponse.json({ error: 'CoinGate nincs konfigurálva (demo kikapcsolva).' }, { status: 501 })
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
        hint: 'Alap: SOL, ETH, USDC. BTC: COINGATE_ENABLE_BTC. USDT: COINGATE_ENABLE_USDT.',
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

  const { authorizeCheckoutOrderAccess } = await import('@/lib/checkout-order-auth')
  const allowed = await authorizeCheckoutOrderAccess(request, order)
  const bodyToken = typeof (body as { orderToken?: string }).orderToken === 'string'
    ? (body as { orderToken?: string }).orderToken
    : ''
  const { verifyCheckoutOrderToken } = await import('@/lib/checkout-order-token')
  if (!allowed && !(bodyToken && verifyCheckoutOrderToken(bodyToken, order.id))) {
    return NextResponse.json({ error: 'Nincs jogosultság ehhez a rendeléshez.' }, { status: 403 })
  }

  const networkId = typeof body.networkId === 'string' ? body.networkId.trim() : undefined
  const appUrl = resolvePublicAppUrl()

  if (!live) {
    const payAmount = estimateCryptoPayAmount({ totalHuf: order.totalHuf, currency: payCurrency })
    const paymentUrl = `${appUrl}/fizetes/kripto?order=${encodeURIComponent(orderId)}&demo=1`
    const record = await prisma.cryptoPayment.create({
      data: {
        orderId,
        providerOrderId: `demo-${orderId}-${Date.now()}`,
        status: 'demo',
        priceAmountHuf: order.totalHuf,
        payCurrency,
        payAmount: new Prisma.Decimal(payAmount),
        paymentUrl,
        callbackTokenHash: 'demo',
        rawPayload: { demo: true, networkId } as Prisma.InputJsonValue,
      },
    })
    return NextResponse.json({
      cryptoPaymentId: record.id,
      providerOrderId: record.providerOrderId,
      status: record.status,
      paymentUrl: record.paymentUrl,
      payCurrency: record.payCurrency,
      payAmount: payAmount,
      priceAmountHuf: record.priceAmountHuf,
      receiveCurrency: record.receiveCurrency,
      demo: true,
      networkId,
    })
  }

  const { token, tokenHash } = generateCallbackToken()
  const callbackUrl = `${appUrl}/api/coingate/webhook`
  const successUrl = `${appUrl}/fizetes/kripto?order=${encodeURIComponent(orderId)}`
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
      rawPayload: { ...(cgOrder as object), networkId } as Prisma.InputJsonValue,
    },
  })

  return NextResponse.json({
    cryptoPaymentId: record.id,
    providerOrderId,
    status: record.status,
    paymentUrl: record.paymentUrl,
    payCurrency: record.payCurrency,
    payAmount: payAmount?.toString() ?? null,
    priceAmountHuf: record.priceAmountHuf,
    receiveCurrency: record.receiveCurrency,
    demo: false,
    networkId,
  })
}