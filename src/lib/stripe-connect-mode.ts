import { readEnv } from '@/lib/bootstrap-auth-env'

export function stripeConnectMode(): 'test' | 'live' | 'unconfigured' {
  const key = readEnv('STRIPE_SECRET_KEY')
  if (!key) return 'unconfigured'
  if (key.startsWith('sk_test_')) return 'test'
  if (key.startsWith('sk_live_')) return 'live'
  return 'unconfigured'
}

export function isStripeConnectTestReady(): boolean {
  return stripeConnectMode() === 'test' && Boolean(readEnv('STRIPE_SECRET_KEY'))
}