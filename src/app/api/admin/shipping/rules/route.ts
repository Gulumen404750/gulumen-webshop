import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import {
  getFreeShippingRulesFromDb,
  saveFreeShippingRulesToDb,
} from '@/lib/shipping/free-shipping-settings-db'
import { mergeFreeShippingRules } from '@/lib/shipping/free-shipping-settings'
import { getCourierProviderConfigs, isRealCourierDispatchAllowed } from '@/lib/shipping/courier-registry'
import { SHIPPING_CARRIER_LABELS } from '@/lib/shipping/carriers'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const rules = await getFreeShippingRulesFromDb()
  const couriers = getCourierProviderConfigs().map((c) => ({
    ...c,
    label: SHIPPING_CARRIER_LABELS[c.carrierId],
  }))

  return NextResponse.json({
    rules,
    couriers,
    realDispatchAllowed: isRealCourierDispatchAllowed(),
  })
}

export async function PUT(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const rules = mergeFreeShippingRules((body as { rules?: unknown }).rules ?? body)
  const saved = await saveFreeShippingRulesToDb(rules)
  return NextResponse.json({ ok: true, rules: saved })
}