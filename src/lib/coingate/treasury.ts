import { Prisma } from '@prisma/client'
import type { CoingateWebhookPayload } from '@/lib/coingate/webhook-parse'

const RATE_SOURCE_COINGATE = 'coingate_webhook'

export type TreasuryInputs = {
  orderId: string
  salePriceHuf: number
  asset: string
  payAmountStr: string | null | undefined
  providerOrderId: string
  chainTxHash?: string | null
  webhookPayload: CoingateWebhookPayload
}

export type ComputedTreasury = {
  cryptoAmount: Prisma.Decimal
  rateHufPerUnit: Prisma.Decimal
  rateKnown: boolean
  ledgerNote: string | null
  ledgerTxHashKey: string
}

function decimalFromAmount(raw: string): Prisma.Decimal | null {
  const trimmed = raw.trim()
  if (!trimmed || !/^\d+(\.\d+)?$/.test(trimmed)) return null
  try {
    const d = new Prisma.Decimal(trimmed)
    if (d.lte(0)) return null
    return d
  } catch {
    return null
  }
}

/** Idempotens főkönyvi kulcs: lánctx vagy CoinGate order id prefix. */
export function ledgerTxHashKey(chainTxHash: string | null | undefined, providerOrderId: string): string {
  const chain = chainTxHash?.trim()
  if (chain) return chain
  return `coingate:order:${providerOrderId}`
}

/**
 * Árfolyam: salePriceHuf / pay_amount (HUF per 1 egység kriptó).
 * Ha nem számolható pontosan, rate null – a note-ban jelezzük.
 */
export function computeTreasuryFromWebhook(input: TreasuryInputs): ComputedTreasury | null {
  const amountRaw =
    input.payAmountStr ??
    (input.webhookPayload.pay_amount != null ? String(input.webhookPayload.pay_amount) : null)

  if (!amountRaw) return null
  const cryptoAmount = decimalFromAmount(amountRaw)
  if (!cryptoAmount) return null

  const sale = new Prisma.Decimal(input.salePriceHuf)
  let rateHufPerUnit = new Prisma.Decimal(0)
  let rateKnown = false
  let ledgerNote: string | null = null

  try {
    const computedRate = sale.div(cryptoAmount).toDecimalPlaces(8)
    if (computedRate.gt(0)) {
      rateHufPerUnit = computedRate
      rateKnown = true
    }
  } catch {
    ledgerNote = 'Pontos HUF/kriptó árfolyam nem számolható a webhook pay_amount mezőből.'
  }

  if (!rateKnown) {
    ledgerNote =
      ledgerNote ??
      'Árfolyam hiányzik vagy érvénytelen – manuális ellenőrzés szükséges (coingate_webhook).'
  }

  return {
    cryptoAmount,
    rateHufPerUnit,
    rateKnown,
    ledgerNote,
    ledgerTxHashKey: ledgerTxHashKey(input.chainTxHash, input.providerOrderId),
  }
}

export type PrismaTx = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

/**
 * Append-only főkönyv + árfolyam-napló (paid esemény, idempotens txHash kulccsal).
 */
export async function appendTreasuryOnPaid(
  tx: PrismaTx,
  input: TreasuryInputs
): Promise<{ ledgerCreated: boolean; rateLogCreated: boolean }> {
  const computed = computeTreasuryFromWebhook(input)
  if (!computed) {
    const txKey = ledgerTxHashKey(input.chainTxHash, input.providerOrderId)
    const existingMissing = await tx.cryptoLedgerEntry.findUnique({ where: { txHash: txKey } })
    if (existingMissing) {
      return { ledgerCreated: false, rateLogCreated: false }
    }
    await tx.cryptoLedgerEntry.create({
      data: {
        orderId: input.orderId,
        salePriceHuf: input.salePriceHuf,
        asset: input.asset.toUpperCase(),
        cryptoAmount: new Prisma.Decimal(0),
        rateHufPerUnit: new Prisma.Decimal(0),
        rateSource: RATE_SOURCE_COINGATE,
        txHash: txKey,
        ts: new Date(),
        note: 'Fizetés paid, de pay_amount hiányzik vagy érvénytelen – nincs pontos kriptómennyiség.',
      },
    })
    return { ledgerCreated: true, rateLogCreated: false }
  }

  const existing = await tx.cryptoLedgerEntry.findUnique({
    where: { txHash: computed.ledgerTxHashKey },
  })
  if (existing) {
    return { ledgerCreated: false, rateLogCreated: false }
  }

  await tx.cryptoLedgerEntry.create({
    data: {
      orderId: input.orderId,
      salePriceHuf: input.salePriceHuf,
      asset: input.asset.toUpperCase(),
      cryptoAmount: computed.cryptoAmount,
      rateHufPerUnit: computed.rateHufPerUnit,
      rateSource: RATE_SOURCE_COINGATE,
      txHash: computed.ledgerTxHashKey,
      ts: new Date(),
      note: computed.ledgerNote,
    },
  })

  let rateLogCreated = false
  if (computed.rateKnown && computed.rateHufPerUnit.gt(0)) {
    await tx.cryptoRateLog.create({
      data: {
        asset: input.asset.toUpperCase(),
        fiatCurrency: 'HUF',
        rate: computed.rateHufPerUnit,
        source: RATE_SOURCE_COINGATE,
        orderId: input.orderId,
      },
    })
    rateLogCreated = true
  }

  return { ledgerCreated: true, rateLogCreated }
}

export { RATE_SOURCE_COINGATE }