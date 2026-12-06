import { NextResponse } from 'next/server'
import { getRequestCountryCode } from '@/lib/request-ip'

export async function GET(request: Request) {
  return NextResponse.json(
    { countryCode: getRequestCountryCode(request) },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}