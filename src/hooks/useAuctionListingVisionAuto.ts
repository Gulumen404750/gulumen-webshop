'use client'

import { useEffect, useRef, useState } from 'react'
import type { ListingProductDraft } from '@/components/auction/AuctionListingProductStep'
import {
  applyListingVisionSuggestion,
  listingVisionFingerprint,
  requestListingVisionAnalyze,
  visionReadyListingImageUrls,
} from '@/lib/auction-listing-vision-client'

/** Első feltöltött fotó után automatikus vision – fingerprint cache, lépésváltás nem indít újat. */
export function useAuctionListingVisionAuto({
  imageUrls,
  draft,
  setDraft,
}: {
  imageUrls: string[]
  draft: ListingProductDraft
  setDraft: React.Dispatch<React.SetStateAction<ListingProductDraft>>
}) {
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const inFlightFingerprintRef = useRef<string | null>(null)
  const failedFingerprintRef = useRef<Set<string>>(new Set())
  const readyUrls = visionReadyListingImageUrls(imageUrls)
  const fingerprint = readyUrls.length > 0 ? listingVisionFingerprint(imageUrls) : ''
  const sellerHintRef = useRef(draft.aiSellerHint)
  sellerHintRef.current = draft.aiSellerHint

  useEffect(() => {
    if (readyUrls.length === 0) return
    if (!fingerprint) return
    if (draft.aiVisionCache?.fingerprint === fingerprint) return
    if (failedFingerprintRef.current.has(fingerprint)) return
    if (inFlightFingerprintRef.current === fingerprint) return

    let cancelled = false
    inFlightFingerprintRef.current = fingerprint
    setAiError('')
    setAiBusy(true)

    void (async () => {
      const result = await requestListingVisionAnalyze({
        imageUrls: readyUrls,
        sellerHint: sellerHintRef.current || undefined,
      })
      if (cancelled) return
      if (result.ok) {
        setDraft((d) => {
          if (d.aiVisionCache?.fingerprint === fingerprint) return d
          return applyListingVisionSuggestion(d, result.suggestion, result.fingerprint)
        })
      } else if (result.error !== 'missing_image_urls') {
        failedFingerprintRef.current.add(fingerprint)
        setAiError(result.error)
      }
      setAiBusy(false)
      inFlightFingerprintRef.current = null
    })()

    return () => {
      cancelled = true
    }
  }, [fingerprint, draft.aiVisionCache?.fingerprint, readyUrls, setDraft])

  return { aiBusy, aiError, setAiError, visionReadyCount: readyUrls.length }
}