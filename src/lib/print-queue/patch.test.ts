import { describe, expect, it } from 'vitest'
import { buildPrintQueueUpdateData, parsePrintQueuePatchBody } from '@/lib/print-queue/patch'

describe('parsePrintQueuePatchBody', () => {
  it('elfogadja a státuszváltást és nyomtató mezőket', () => {
    const body = parsePrintQueuePatchBody({
      status: 'printing',
      assignedPrinter: 'P1S-2',
      assignedBot: 'Drónos bot',
    })
    expect(body).toEqual({
      status: 'printing',
      assignedPrinter: 'P1S-2',
      assignedBot: 'Drónos bot',
    })
  })
})

describe('buildPrintQueueUpdateData', () => {
  it('done állapotnál completedAt időbélyeg', () => {
    const now = new Date('2026-02-01T10:00:00Z')
    const data = buildPrintQueueUpdateData({ status: 'done' }, now)
    expect(data.completedAt).toEqual(now)
  })
})