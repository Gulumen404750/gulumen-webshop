import { NextResponse } from 'next/server'
import { getConfiguredHufPerEur } from '@/lib/euro-rate'

/** A pénztár ugyanazt a szerverárfolyamot kapja, amivel a Stripe terhel. */
export async function GET() {
  return NextResponse.json({ hufPerEur: getConfiguredHufPerEur() })
}
