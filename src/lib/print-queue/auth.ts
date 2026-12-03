import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { secureCompare } from '@/lib/secure-compare'
import { PRINT_BOT_TOKEN_HEADER } from '@/lib/print-queue/config'

export type PrintQueueAuthResult =
  | { ok: true; via: 'admin' | 'print_bot' }
  | { ok: false; response: NextResponse }

export function authorizePrintBot(request: Request): boolean {
  const expected = process.env.PRINT_BOT_API_TOKEN?.trim()
  if (!expected) return false
  const provided = request.headers.get(PRINT_BOT_TOKEN_HEADER)
  return secureCompare(provided, expected)
}

/** Admin session VAGY nyomtató-bot token (timing-safe). */
export async function authorizePrintQueueRequest(
  request: Request
): Promise<PrintQueueAuthResult> {
  if (authorizePrintBot(request)) {
    return { ok: true, via: 'print_bot' }
  }
  const gate = await requireAdminPermission('orders:read')
  if (!gate.ok) return gate
  return { ok: true, via: 'admin' }
}