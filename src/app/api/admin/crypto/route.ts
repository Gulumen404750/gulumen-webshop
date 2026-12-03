import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import { isCoingatePaidStatus } from '@/lib/coingate/webhook-parse'
import { COINGATE_RECEIVE_CURRENCY } from '@/lib/coingate/assets'
import { isCoingateBtcEnabled, isCoingateConfigured } from '@/lib/coingate/config'
import {
  encodeCryptoLedgerCsvUtf8Bom,
  type CryptoLedgerCsvRow,
} from '@/lib/crypto-ledger-csv'

const DEFAULT_LIMIT = 100
const MAX_LIMIT = 200

function decimalToString(value: { toString(): string } | null | undefined): string | null {
  if (value == null) return null
  return value.toString()
}

function buildSummary(
  payments: {
    status: string
    priceAmountHuf: number
    payCurrency: string
    receiveCurrency: string
  }[]
) {
  const paid = payments.filter((p) => isCoingatePaidStatus(p.status))
  const byAsset: Record<string, { count: number; totalHuf: number }> = {}
  let totalPaidHuf = 0
  for (const p of paid) {
    totalPaidHuf += p.priceAmountHuf
    const asset = p.payCurrency
    if (!byAsset[asset]) byAsset[asset] = { count: 0, totalHuf: 0 }
    byAsset[asset].count += 1
    byAsset[asset].totalHuf += p.priceAmountHuf
  }
  const receiveSample =
    payments.find((p) => p.receiveCurrency)?.receiveCurrency ?? COINGATE_RECEIVE_CURRENCY

  return {
    paidCount: paid.length,
    totalPaidHuf,
    byAsset,
    treasuryMode: receiveSample,
    btcEnabled: isCoingateBtcEnabled(),
    coingateConfigured: isCoingateConfigured(),
  }
}

/**
 * GET /api/admin/crypto
 * Kriptó fizetések, bevételi főkönyv, árfolyam-napló + összesítő.
 * Query: limit (max 200), format=csv (csak főkönyv export).
 */
export async function GET(request: Request) {
  const gate = await requireAdminPermission('orders:read')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Az adatbázis nincs konfigurálva.' }, { status: 503 })
  }

  const { searchParams } = new URL(request.url)
  const format = searchParams.get('format')?.trim().toLowerCase()
  const limit = Math.min(
    Math.max(Number(searchParams.get('limit')) || DEFAULT_LIMIT, 1),
    MAX_LIMIT
  )

  const [payments, ledgerEntries, rateLogs] = await Promise.all([
    prisma.cryptoPayment.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        orderId: true,
        status: true,
        payCurrency: true,
        payAmount: true,
        receiveCurrency: true,
        priceAmountHuf: true,
        txHash: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.cryptoLedgerEntry.findMany({
      orderBy: { ts: 'desc' },
      take: limit,
    }),
    prisma.cryptoRateLog.findMany({
      orderBy: { capturedAt: 'desc' },
      take: limit,
    }),
  ])

  if (format === 'csv') {
    const csvRows: CryptoLedgerCsvRow[] = ledgerEntries.map((e) => ({
      orderId: e.orderId,
      salePriceHuf: e.salePriceHuf,
      asset: e.asset,
      cryptoAmount: e.cryptoAmount.toString(),
      rateHufPerUnit: e.rateHufPerUnit.toString(),
      rateSource: e.rateSource,
      txHash: e.txHash,
      forwardStatus: e.forwardStatus,
      forwardTxHash: e.forwardTxHash,
      ts: e.ts,
      note: e.note,
    }))
    const filename = `kripto-fokonyv-${new Date().toISOString().slice(0, 10)}.csv`
    const body = encodeCryptoLedgerCsvUtf8Bom(csvRows)
    return new NextResponse(Buffer.from(body), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  }

  const summaryPayments = await prisma.cryptoPayment.findMany({
    where: { status: 'paid' },
    select: {
      status: true,
      priceAmountHuf: true,
      payCurrency: true,
      receiveCurrency: true,
    },
    take: 5000,
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({
    summary: buildSummary(summaryPayments),
    payments: payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      status: p.status,
      payCurrency: p.payCurrency,
      payAmount: decimalToString(p.payAmount),
      receiveCurrency: p.receiveCurrency,
      priceAmountHuf: p.priceAmountHuf,
      txHash: p.txHash,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
    ledgerEntries: ledgerEntries.map((e) => ({
      id: e.id,
      orderId: e.orderId,
      salePriceHuf: e.salePriceHuf,
      asset: e.asset,
      cryptoAmount: e.cryptoAmount.toString(),
      rateHufPerUnit: e.rateHufPerUnit.toString(),
      rateSource: e.rateSource,
      txHash: e.txHash,
      forwardStatus: e.forwardStatus,
      forwardTxHash: e.forwardTxHash,
      ts: e.ts.toISOString(),
      note: e.note,
    })),
    rateLogs: rateLogs.map((r) => ({
      id: r.id,
      asset: r.asset,
      fiatCurrency: r.fiatCurrency,
      rate: r.rate.toString(),
      source: r.source,
      orderId: r.orderId,
      capturedAt: r.capturedAt.toISOString(),
    })),
  })
}