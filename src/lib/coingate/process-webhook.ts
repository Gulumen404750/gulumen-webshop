import { verifyCallbackToken } from '@/lib/coingate/callback-token'
import { coingateFetchOrder } from '@/lib/coingate/client'
import { applyCoingatePaymentUpdate } from '@/lib/coingate/handle-paid'
import {
  isCoingatePaidStatus,
  normalizeCoingateStatus,
  providerOrderIdFromWebhook,
  type CoingateWebhookPayload,
} from '@/lib/coingate/webhook-parse'
import { prisma, isDbConfigured } from '@/lib/prisma'

export type CoingateWebhookResult =
  | { ok: true; status: string; idempotent: boolean }
  | { ok: false; code: string; message: string; httpStatus: number }

export async function processCoingateWebhook(
  payload: CoingateWebhookPayload,
  options?: { verifyRemoteStatus?: boolean }
): Promise<CoingateWebhookResult> {
  if (!isDbConfigured()) {
    return {
      ok: false,
      code: 'db_not_configured',
      message: 'Adatbázis nincs konfigurálva.',
      httpStatus: 503,
    }
  }

  const providerOrderId = providerOrderIdFromWebhook(payload)
  if (!providerOrderId) {
    return {
      ok: false,
      code: 'invalid_payload',
      message: 'Hiányzó CoinGate order id.',
      httpStatus: 400,
    }
  }

  const payment = await prisma.cryptoPayment.findUnique({
    where: { providerOrderId },
  })
  if (!payment) {
    return {
      ok: false,
      code: 'payment_not_found',
      message: 'Ismeretlen CoinGate rendelés.',
      httpStatus: 404,
    }
  }

  const token = typeof payload.token === 'string' ? payload.token : null
  if (!verifyCallbackToken(token, payment.callbackTokenHash)) {
    return {
      ok: false,
      code: 'invalid_token',
      message: 'Érvénytelen callback token.',
      httpStatus: 401,
    }
  }

  let status = normalizeCoingateStatus(payload.status)
  let payAmount = payload.pay_amount
  let remotePayload: CoingateWebhookPayload = payload

  if (options?.verifyRemoteStatus !== false) {
    try {
      const remote = await coingateFetchOrder(providerOrderId)
      if (remote?.status) {
        status = normalizeCoingateStatus(remote.status)
        if (remote.pay_amount != null) payAmount = remote.pay_amount
        remotePayload = { ...payload, ...remote, token: payload.token }
      }
    } catch {
      // Webhook státusz marad – nem blokkoljuk a feldolgozást
    }
  }

  const alreadyPaid = normalizeCoingateStatus(payment.status) === 'paid'
  const idempotent = alreadyPaid && (isCoingatePaidStatus(status) || status === payment.status)

  await applyCoingatePaymentUpdate({
    payment: {
      id: payment.id,
      orderId: payment.orderId,
      status: payment.status,
      priceAmountHuf: payment.priceAmountHuf,
      payCurrency: payment.payCurrency,
      providerOrderId: payment.providerOrderId,
    },
    newStatus: status,
    payload: remotePayload,
    payAmount,
    txHash: payment.txHash,
  })

  return { ok: true, status, idempotent }
}