import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import {
  processEndingSoonAuctionNotifications,
  processEndingSoonFavoriteEmails,
} from '@/lib/auction-notification-jobs'

/**
 * GET /api/cron/auction-notifications
 * Railway / külső cron: ending_soon értesítések (ajánlott: 15 percenként).
 */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  try {
    const web = await processEndingSoonAuctionNotifications()
    const email = await processEndingSoonFavoriteEmails()
    return NextResponse.json({ ...web, ...email })
  } catch (e) {
    console.error('[cron/auction-notifications]', e)
    return NextResponse.json({ error: 'internal' }, { status: 500 })
  }
}