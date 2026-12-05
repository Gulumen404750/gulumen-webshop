import { NextResponse } from 'next/server'
import { listAllowedPayCurrencies } from '@/lib/coingate/assets'
import { getCryptoPaymentsPublicSnapshot } from '@/lib/crypto-payments/feature'
import { CRYPTO_QUOTE_VALID_MINUTES } from '@/lib/crypto-payments/networks'

export async function GET() {
  const snapshot = getCryptoPaymentsPublicSnapshot()
  return NextResponse.json({
    ...snapshot,
    currencies: listAllowedPayCurrencies(),
    quoteValidMinutes: CRYPTO_QUOTE_VALID_MINUTES,
  })
}