import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { uploadOptimizedImageFile, isAllowedImageFile } from '@/lib/image-upload'
import { MAX_IMAGE_INPUT_SIZE } from '@/lib/image-optimize'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function POST(request: Request) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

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

  if (file.size > MAX_IMAGE_INPUT_SIZE) {
    return NextResponse.json(
      {
        error: 'too_large',
        message: `A kép legfeljebb ${Math.round(MAX_IMAGE_INPUT_SIZE / 1024 / 1024)} MB lehet.`,
      },
      { status: 400 }
    )
  }
  if (!isAllowedImageFile(file)) {
    return NextResponse.json({ error: 'invalid_type' }, { status: 400 })
  }

  const baseName = `auction-${userId.slice(0, 8)}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const clientOptimized =
    formData.get('clientOptimized') === '1' || formData.get('clientOptimized') === 'true'

  try {
    const stored = await uploadOptimizedImageFile(file, baseName, {
      clientOptimized,
      persistentOnly: true,
      withDisplayVariants: false,
    })
    return NextResponse.json({ ok: true, url: stored.url, storage: stored.storage })
  } catch (err) {
    console.error('auction upload error', err)
    const msg = err instanceof Error ? err.message : ''
    if (msg.includes('Bunny Storage nincs beállítva')) {
      return NextResponse.json(
        {
          error: 'storage_not_configured',
          message:
            'Az aukciós fotók tartós tárolása nincs beállítva élesben (Bunny Storage). Kérjük az üzemeltetőt.',
        },
        { status: 503 }
      )
    }
    return NextResponse.json(
      { error: 'upload_failed', message: 'upload_failed' },
      { status: 500 }
    )
  }
}