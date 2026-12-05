import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { suggestProductFromImageUrl } from '@/lib/auction-vision'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = (await request.json()) as { imageUrl?: string }
  if (!body.imageUrl?.trim()) {
    return NextResponse.json({ error: 'missing_image_url' }, { status: 400 })
  }
  const result = await suggestProductFromImageUrl(body.imageUrl.trim())
  if (!result.ok && result.code === 'blocked') {
    return NextResponse.json({ error: 'blocked', message: result.message }, { status: 503 })
  }
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 502 })
  }
  return NextResponse.json(result)
}