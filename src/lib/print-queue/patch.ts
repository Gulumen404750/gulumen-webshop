import type { PrintQueueStatus } from '@/lib/print-queue/types'
import { PRINT_QUEUE_STATUSES } from '@/lib/print-queue/types'

export type PrintQueuePatchBody = {
  status?: PrintQueueStatus
  assignedPrinter?: string | null
  assignedBot?: string | null
  estimatedPrintMinutes?: number
  notes?: string | null
}

export function parsePrintQueuePatchBody(raw: unknown): PrintQueuePatchBody | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const body: PrintQueuePatchBody = {}

  if (o.status !== undefined) {
    const status = String(o.status).trim().toLowerCase()
    if (!(PRINT_QUEUE_STATUSES as readonly string[]).includes(status)) return null
    body.status = status as PrintQueueStatus
  }

  if (o.assignedPrinter !== undefined) {
    const v = o.assignedPrinter
    body.assignedPrinter =
      v === null ? null : typeof v === 'string' ? v.trim().slice(0, 64) || null : null
  }

  if (o.assignedBot !== undefined) {
    const v = o.assignedBot
    body.assignedBot =
      v === null ? null : typeof v === 'string' ? v.trim().slice(0, 64) || null : null
  }

  if (o.estimatedPrintMinutes !== undefined) {
    const n = Number(o.estimatedPrintMinutes)
    if (!Number.isFinite(n) || n < 1 || n > 60 * 24 * 14) return null
    body.estimatedPrintMinutes = Math.round(n)
  }

  if (o.notes !== undefined) {
    const v = o.notes
    body.notes = v === null ? null : typeof v === 'string' ? v.trim().slice(0, 2000) || null : null
  }

  if (
    body.status === undefined &&
    body.assignedPrinter === undefined &&
    body.assignedBot === undefined &&
    body.estimatedPrintMinutes === undefined &&
    body.notes === undefined
  ) {
    return null
  }

  return body
}

export function buildPrintQueueUpdateData(
  body: PrintQueuePatchBody,
  now: Date = new Date()
): Record<string, unknown> {
  const data: Record<string, unknown> = {}

  if (body.assignedPrinter !== undefined) data.assignedPrinter = body.assignedPrinter
  if (body.assignedBot !== undefined) data.assignedBot = body.assignedBot
  if (body.estimatedPrintMinutes !== undefined) {
    data.estimatedPrintMinutes = body.estimatedPrintMinutes
  }
  if (body.notes !== undefined) data.notes = body.notes

  if (body.status !== undefined) {
    data.status = body.status
    if (body.status === 'printing') {
      data.startedAt = now
      // Route may preserve existing startedAt if already set.
    }
    if (body.status === 'done' || body.status === 'failed') {
      data.completedAt = now
    }
    if (body.status === 'queued') {
      data.startedAt = null
      data.completedAt = null
    }
  }

  return data
}