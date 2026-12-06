export type AuctionListingProductField = 'title' | 'description'

export type AuctionListingProductFieldErrors = Partial<Record<AuctionListingProductField, string>>

export function isNonEmptyListingText(value: string): boolean {
  return value.trim().length > 0
}

export function validateAuctionListingProductFields(input: {
  title: string
  description: string
  messages?: { titleRequired: string; descriptionRequired: string }
}): {
  ok: true
} | {
  ok: false
  firstInvalidField: AuctionListingProductField
  fieldErrors: AuctionListingProductFieldErrors
} {
  const titleRequired = input.messages?.titleRequired ?? 'listing_title_required'
  const descriptionRequired = input.messages?.descriptionRequired ?? 'listing_description_required'
  const fieldErrors: AuctionListingProductFieldErrors = {}
  if (!isNonEmptyListingText(input.title)) fieldErrors.title = titleRequired
  if (!isNonEmptyListingText(input.description)) fieldErrors.description = descriptionRequired
  if (Object.keys(fieldErrors).length === 0) return { ok: true }
  const firstInvalidField: AuctionListingProductField = fieldErrors.title ? 'title' : 'description'
  return { ok: false, firstInvalidField, fieldErrors }
}

/** API hiba → wizard lépés és mező (új hirdetés). */
export function auctionListingCreateErrorTarget(error: string): {
  wizardStep: number
  field?: AuctionListingProductField
} | null {
  switch (error) {
    case 'listing_title_required':
      return { wizardStep: 1, field: 'title' }
    case 'listing_description_required':
      return { wizardStep: 1, field: 'description' }
    case 'shipping_methods_required':
    case 'shipping_method_invalid':
    case 'shipping_method_unavailable':
      return { wizardStep: 3 }
    case 'validation':
      return { wizardStep: 1 }
    default:
      return null
  }
}