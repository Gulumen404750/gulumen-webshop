import { NextResponse } from 'next/server'
import { listAllowedPayCurrencies } from '@/lib/coingate/assets'
import { getCryptoPaymentsPublicSnapshot } from '@/lib/crypto-payments/feature'
import { isCryptoOwnerPreviewSession } from '@/lib/crypto-payments/owner-preview'
import { CRYPTO_QUOTE_VALID_MINUTES } from '@/lib/crypto-payments/networks'
import { getServerSession } from '@/lib/auth'

export async function GET() {
  const session = await getServerSession()
  const ownerPreviewSession = isCryptoOwnerPreviewSession(session)
  const snapshot = getCryptoPaymentsPublicSnapshot({ ownerPreviewSession })
  return NextResponse.json({
    ...snapshot,
    currencies: listAllowedPayCurrencies(),
    quoteValidMinutes: CRYPTO_QUOTE_VALID_MINUTES,
  })
}