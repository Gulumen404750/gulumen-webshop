import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { rateLimit } from '@/lib/rate-limit'
import { isAuctionPublicBetaEnabled } from '@/lib/auction-beta'
import { uploadOptimizedImageFile, isAllowedImageFile } from '@/lib/image-upload'
import { MAX_IMAGE_INPUT_SIZE } from '@/lib/image-optimize'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BETA_FEEDBACK_MAX_BYTES = Math.min(MAX_IMAGE_INPUT_SIZE, 8 * 1024 * 1024)

export async function POST(request: Request) {
  if (!isAuctionPublicBetaEnabled()) {
    return NextResponse.json({ error: 'beta_not_active' }, { status: 404 })
  }
  const limit = await rateLimit(request, { maxPerWindow: 10, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }

  const session = await getSession(request)
  const userId = session ? await resolveSessionUserId(session) : null
  if (!userId) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'invalid_form' }, { status: 400 })
  }

  const file = formData.get('file')
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: 'no_file' }, { status: 400 })
  }
  if (file.size > BETA_FEEDBACK_MAX_BYTES) {
    return NextResponse.json({ error: 'too_large' }, { status: 400 })
  }
  if (!isAllowedImageFile(file)) {
    return NextResponse.json({ error: 'invalid_type' }, { status: 400 })
  }

  const baseName = `beta-feedback-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  try {
    const stored = await uploadOptimizedImageFile(file, baseName, { withDisplayVariants: false })
    return NextResponse.json({ ok: true, url: stored.url })
  } catch (err) {
    console.error('[beta-feedback upload]', err)
    return NextResponse.json({ error: 'upload_failed' }, { status: 500 })
  }
}
