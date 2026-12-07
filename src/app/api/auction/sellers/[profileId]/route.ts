import { NextResponse } from 'next/server'
import { getPublicSellerProfile } from '@/lib/auction-seller-public'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: { profileId: string } }
) {
  const profile = await getPublicSellerProfile(params.profileId)
  if (!profile) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  const { userId: _u, ...publicProfile } = profile
  return NextResponse.json({ profile: publicProfile })
}