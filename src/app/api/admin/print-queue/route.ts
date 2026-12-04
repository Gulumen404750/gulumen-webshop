import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { authorizePrintQueueRequest } from '@/lib/print-queue/auth'
import { PRINT_QUEUE_DELAY_THRESHOLD_MINUTES } from '@/lib/print-queue/config'
import { groupPrintQueueItems, summarizePrintQueue } from '@/lib/print-queue/group'
import { serializePrintQueueResponse } from '@/lib/print-queue/serialize'
import { PRINT_QUEUE_STATUSES } from '@/lib/print-queue/types'

/**
 * GET /api/admin/print-queue
 * Admin session vagy x-print-bot-token. Query: status (opcionális szűrő).
 */
export async function GET(request: Request) {
  const auth = await authorizePrintQueueRequest(request)
  if (!auth.ok) return auth.response

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Az adatbázis nincs konfigurálva.' }, { status: 503 })
  }

  const { searchParams } = new URL(request.url)
  const statusFilter = searchParams.get('status')?.trim().toLowerCase()
  if (
    statusFilter &&
    !(PRINT_QUEUE_STATUSES as readonly string[]).includes(statusFilter)
  ) {
    return NextResponse.json({ error: 'Érvénytelen státusz szűrő.' }, { status: 400 })
  }

  const items = await prisma.printQueueItem.findMany({
    where: statusFilter ? { status: statusFilter } : undefined,
    orderBy: [{ orderedAt: 'asc' }, { id: 'asc' }],
  })

  const { flat, groups } = groupPrintQueueItems(items)
  const summary = summarizePrintQueue(flat)

  return NextResponse.json(
    serializePrintQueueResponse({
      flat,
      groups,
      summary,
      delayThresholdMinutes: PRINT_QUEUE_DELAY_THRESHOLD_MINUTES,
    })
  )
}