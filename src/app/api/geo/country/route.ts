import { NextResponse } from 'next/server'
import { countryCodeFromSignals } from '@/lib/ip-country'

export async function GET(request: Request) {
  const countryCode = await countryCodeFromSignals((name) => request.headers.get(name))
  return NextResponse.json(
    { countryCode },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}