import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import { isCoingatePaidStatus } from '@/lib/coingate/webhook-parse'
import { COINGATE_RECEIVE_CURRENCY } from '@/lib/coingate/assets'
import { isCoingateBtcEnabled, isCoingateConfigured } from '@/lib/coingate/config'
import { encodeAccountantExportCsvUtf8Bom, buildAccountantExportJson } from '@/lib/crypto-treasury/accountant-export'
import { DEFAULT_CRYPTO_TREASURY_SETTINGS, TREASURY_DISCLAIMER } from '@/lib/crypto-treasury/constants'
import { mapLedgerRow, mapRateRow } from '@/lib/crypto-treasury/serialize'
import { buildWeeklyReportData, renderWeeklyReportText } from '@/lib/crypto-treasury/weekly-report'

const DEFAULT_LIMIT = 100
const MAX_LIMIT = 200
const TREASURY_DATA_CAP = 5000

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
 * Treasury / könyvelés adatok + export (?format=csv|json).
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

  const [payments, ledgerRaw, rateRaw] = await Promise.all([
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
      take: TREASURY_DATA_CAP,
    }),
    prisma.cryptoRateLog.findMany({
      orderBy: { capturedAt: 'desc' },
      take: TREASURY_DATA_CAP,
    }),
  ])

  const allLedger = ledgerRaw.map(mapLedgerRow)
  const allRates = rateRaw.map(mapRateRow)
  const exportInput = { ledgerEntries: allLedger, rateLogs: allRates }

  if (format === 'csv') {
    const filename = `kripto-konyveloi-${new Date().toISOString().slice(0, 10)}.csv`
    const body = encodeAccountantExportCsvUtf8Bom(exportInput)
    return new NextResponse(Buffer.from(body), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  }

  if (format === 'json') {
    const filename = `kripto-konyveloi-${new Date().toISOString().slice(0, 10)}.json`
    return new NextResponse(JSON.stringify(buildAccountantExportJson(exportInput), null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  }

  const weeklyReport = buildWeeklyReportData(exportInput)
  const weeklyReportText = renderWeeklyReportText(weeklyReport)

  const summaryPayments = await prisma.cryptoPayment.findMany({
    where: { status: 'paid' },
    select: {
      status: true,
      priceAmountHuf: true,
      payCurrency: true,
      receiveCurrency: true,
    },
    take: TREASURY_DATA_CAP,
    orderBy: { createdAt: 'desc' },
  })

  const ledgerEntries = allLedger.slice(0, limit)
  const rateLogs = allRates.slice(0, limit)

  return NextResponse.json({
    summary: buildSummary(summaryPayments),
    disclaimer: TREASURY_DISCLAIMER,
    treasury: {
      settings: DEFAULT_CRYPTO_TREASURY_SETTINGS,
      weeklyReport,
      weeklyReportText,
    },
    payments: payments.map((p) => ({
      id: p.id,
      orderId: p.orderId,
      status: p.status,
      payCurrency: p.payCurrency,
      payAmount: p.payAmount?.toString() ?? null,
      receiveCurrency: p.receiveCurrency,
      priceAmountHuf: p.priceAmountHuf,
      txHash: p.txHash,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
    ledgerEntries,
    rateLogs,
  })
}