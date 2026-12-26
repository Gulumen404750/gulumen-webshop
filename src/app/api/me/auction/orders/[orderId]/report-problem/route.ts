import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { reportAuctionReceiptProblem } from '@/lib/auction-receipt-service'
import { isDbConfigured } from '@/lib/prisma'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const { orderId } = await params
  const body = await request.json().catch(() => ({}))
  const note = typeof body?.note === 'string' ? body.note.slice(0, 2000) : ''
  const result = await reportAuctionReceiptProblem(orderId, userId, note)
  if (!result.ok) {
    const status = result.code === 'not_found' ? 404 : 409
    return NextResponse.json({ error: result.code }, { status })
  }
  return NextResponse.json({ ok: true, already: result.already, payoutStatus: result.payoutStatus })
}
