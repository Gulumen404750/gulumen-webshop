import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { authorizePrintQueueRequest } from '@/lib/print-queue/auth'
import { enrichPrintQueueItem } from '@/lib/print-queue/group'
import {
  buildPrintQueueUpdateData,
  parsePrintQueuePatchBody,
} from '@/lib/print-queue/patch'
import { serializePrintQueueItem } from '@/lib/print-queue/serialize'

type RouteContext = { params: Promise<{ id: string }> }

/**
 * PATCH /api/admin/print-queue/:id
 * Nyomtató kiosztás, státuszváltás, becsült idő frissítése.
 */
export async function PATCH(request: Request, context: RouteContext) {
  const auth = await authorizePrintQueueRequest(request)
  if (!auth.ok) return auth.response

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Az adatbázis nincs konfigurálva.' }, { status: 503 })
  }

  const { id } = await context.params
  if (!id?.trim()) {
    return NextResponse.json({ error: 'Hiányzó azonosító.' }, { status: 400 })
  }

  let bodyRaw: unknown
  try {
    bodyRaw = await request.json()
  } catch {
    return NextResponse.json({ error: 'Érvénytelen JSON.' }, { status: 400 })
  }

  const body = parsePrintQueuePatchBody(bodyRaw)
  if (!body) {
    return NextResponse.json({ error: 'Érvénytelen vagy üres módosítás.' }, { status: 400 })
  }

  const existing = await prisma.printQueueItem.findUnique({ where: { id } })
  if (!existing) {
    return NextResponse.json({ error: 'A sor elem nem található.' }, { status: 404 })
  }

  const now = new Date()
  const data = buildPrintQueueUpdateData(body, now) as Prisma.PrintQueueItemUpdateInput

  if (body.status === 'printing' && existing.startedAt) {
    delete (data as { startedAt?: Date }).startedAt
  }

  const updated = await prisma.printQueueItem.update({
    where: { id },
    data,
  })

  const view = enrichPrintQueueItem(updated)
  return NextResponse.json({ item: serializePrintQueueItem(view) })
}