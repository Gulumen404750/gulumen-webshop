import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { analyzeListingFromImages } from '@/lib/auction-listing-vision'
import { normalizeImageUrl, isValidImageUrl } from '@/lib/product-images'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: { imageUrls?: unknown; sellerHint?: string; saveDraft?: boolean }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const urls = (Array.isArray(body.imageUrls) ? body.imageUrls : [])
    .filter((u): u is string => typeof u === 'string')
    .map(normalizeImageUrl)
    .filter(isValidImageUrl)
    .slice(0, 5)

  if (urls.length === 0) return NextResponse.json({ error: 'missing_image_urls' }, { status: 400 })

  const analyzed = await analyzeListingFromImages(urls, { sellerHint: body.sellerHint })
  if (!analyzed.ok) return NextResponse.json({ ok: false, error: 'vision_unavailable' }, { status: 503 })
  const suggestion = analyzed.suggestion

  if (body.saveDraft) {
    await createKnowledgeEntry({
      kind: KNOWLEDGE_KIND.visionExample,
      status: KNOWLEDGE_STATUS.pendingReview,
      title: suggestion.title?.slice(0, 120) ?? 'Admin vision teszt',
      body: JSON.stringify(suggestion, null, 2),
      source: KNOWLEDGE_SOURCE.adminTest,
      createdByUserId: gate.actor.id,
      metadata: { scopes: ['vision'], imageUrls: urls, suggestion },
    })
  }

  return NextResponse.json({ ok: true, suggestion })
}