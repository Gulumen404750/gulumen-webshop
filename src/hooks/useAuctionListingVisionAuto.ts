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
  const failedFingerprintRef = useRef<Set<string>>(new Set())
  const inFlightFingerprintRef = useRef<string | null>(null)
  const requestGenerationRef = useRef(0)
  const imageUrlsRef = useRef(imageUrls)
  imageUrlsRef.current = imageUrls
  const sellerHintRef = useRef(draft.aiSellerHint)
  sellerHintRef.current = draft.aiSellerHint

  const readyUrls = visionReadyListingImageUrls(imageUrls)
  const fingerprint = readyUrls.length > 0 ? listingVisionFingerprint(imageUrls) : ''

  useEffect(() => {
    if (!fingerprint || readyUrls.length === 0) {
      setAiBusy(false)
      return
    }
    if (draft.aiVisionCache?.fingerprint === fingerprint) {
      setAiBusy(false)
      inFlightFingerprintRef.current = null
      return
    }
    if (failedFingerprintRef.current.has(fingerprint)) {
      setAiBusy(false)
      return
    }
    if (inFlightFingerprintRef.current === fingerprint) return

    const generation = ++requestGenerationRef.current
    inFlightFingerprintRef.current = fingerprint
    setAiError('')
    setAiBusy(true)

    const urls = visionReadyListingImageUrls(imageUrlsRef.current)

    void (async () => {
      try {
        const result = await requestListingVisionAnalyze({
          imageUrls: urls,
          sellerHint: sellerHintRef.current || undefined,
        })
        if (requestGenerationRef.current !== generation) return
        if (result.ok) {
          setDraft((d) => {
            if (d.aiVisionCache?.fingerprint === fingerprint) return d
            return applyListingVisionSuggestion(d, result.suggestion, result.fingerprint)
          })
        } else if (result.error !== 'missing_image_urls') {
          failedFingerprintRef.current.add(fingerprint)
          setAiError(result.error)
        }
      } finally {
        if (requestGenerationRef.current === generation) {
          setAiBusy(false)
          if (inFlightFingerprintRef.current === fingerprint) {
            inFlightFingerprintRef.current = null
          }
        }
      }
    })()
  }, [fingerprint, draft.aiVisionCache?.fingerprint, readyUrls.length, setDraft])

  return { aiBusy, aiError, setAiError, visionReadyCount: readyUrls.length }
}