import { NextResponse } from 'next/server'
import { parseCoingateWebhookBody } from '@/lib/coingate/webhook-parse'
import { processCoingateWebhook } from '@/lib/coingate/process-webhook'
import { getCoingateWebhookSecret } from '@/lib/coingate/config'
import { secureCompare } from '@/lib/secure-compare'
import { logger } from '@/lib/logger'

/**
 * CoinGate callback URL – a create endpoint `callback_url` mezője ide mutat.
 * Opcionális extra védelem: COINGATE_WEBHOOK_SECRET + X-Coingate-Webhook-Secret header.
 */
export async function POST(request: Request) {
  const optionalSecret = getCoingateWebhookSecret()
  if (optionalSecret) {
    const headerSecret = request.headers.get('x-coingate-webhook-secret')
    if (!secureCompare(headerSecret, optionalSecret)) {
      return NextResponse.json({ error: 'Érvénytelen webhook secret.' }, { status: 401 })
    }
  }

  const payload = await parseCoingateWebhookBody(request)
  if (!payload) {
    return NextResponse.json({ error: 'Érvénytelen callback törzs.' }, { status: 400 })
  }

  const result = await processCoingateWebhook(payload)
  if (!result.ok) {
    if (result.code !== 'payment_not_found') {
      logger.warn({ code: result.code }, 'CoinGate webhook elutasítva')
    }
    return NextResponse.json({ error: result.message, code: result.code }, { status: result.httpStatus })
  }

  return NextResponse.json({ ok: true, status: result.status, idempotent: result.idempotent })
}