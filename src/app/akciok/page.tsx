import { redirect } from 'next/navigation'
import { shopDealsListHref } from '@/lib/shop-deals-category'

/** Régi útvonal – akciós termékek szűrt nézet a webshopon. */
export default function DealsPage() {
  redirect(shopDealsListHref('/shop'))
}