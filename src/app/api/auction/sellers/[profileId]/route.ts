import { NextResponse } from 'next/server'
import { getPublicSellerProfile } from '@/lib/auction-seller-public'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ profileId: string }> }
) {
  const { profileId } = await params
  const profile = await getPublicSellerProfile(profileId)
  if (!profile) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const { userId: _u, ...publicProfile } = profile
  return NextResponse.json({ profile: publicProfile })
}