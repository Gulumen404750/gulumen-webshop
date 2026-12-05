import { NextResponse } from 'next/server'
import { closeExpiredAuctions } from '@/lib/auction-service'

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const auth = request.headers.get('authorization')
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }
  }
  const { closed } = await closeExpiredAuctions()
  return NextResponse.json({ closed })
}