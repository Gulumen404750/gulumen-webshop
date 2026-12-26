import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { importAuctionListingsBulk, parseAuctionBulkCsv } from '@/lib/auction-bulk-import'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const limit = await rateLimit(request, { maxPerWindow: 5, windowMs: 60_000 })
  if (!limit.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } })
  const displayName = user?.name?.trim() || 'Eladó'

  const contentType = request.headers.get('content-type') ?? ''
  let listings: unknown[] = []

  if (contentType.includes('application/json')) {
    const body = (await request.json()) as { listings?: unknown[] }
    listings = body.listings ?? []
  } else if (contentType.includes('text/csv') || contentType.includes('multipart/form-data')) {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData()
      const file = form.get('file')
      if (file instanceof File) {
        listings = parseAuctionBulkCsv(await file.text())
      }
    } else {
      listings = parseAuctionBulkCsv(await request.text())
    }
  } else {
    return NextResponse.json({ error: 'unsupported_content_type' }, { status: 415 })
  }

  const result = await importAuctionListingsBulk({ userId, displayName, listings })
  return NextResponse.json(result, { status: result.errors.length ? 207 : 200 })
}