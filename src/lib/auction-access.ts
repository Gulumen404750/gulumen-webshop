import { readEnv } from '@/lib/bootstrap-auth-env'
import { getServerSession, getSession, type SessionUser } from '@/lib/auth'
import { isAuctionPublicEnabled, isAuctionStaffPreviewEnabled } from '@/lib/feature-flags'

function envBool(name: string, defaultValue: boolean): boolean {
  const raw = readEnv(name)?.trim().toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'yes') return true
  if (raw === 'false' || raw === '0' || raw === 'no') return false
  return defaultValue
}

/** Vesszővel elválasztott e-mail címek – tulajdonosi / tesztelői aukció előnézet. */
export function getAuctionPreviewEmailAllowlist(): Set<string> {
  const raw = readEnv('AUCTION_PREVIEW_EMAILS') ?? readEnv('GULUMEN_OWNER_EMAILS') ?? ''
  const set = new Set<string>()
  for (const part of raw.split(/[,;\s]+/)) {
    const email = part.trim().toLowerCase()
    if (email && email.includes('@')) set.add(email)
  }
  return set
}

export function isAuctionPreviewEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const normalized = email.trim().toLowerCase()
  const allow = getAuctionPreviewEmailAllowlist()
  if (allow.size === 0) return false
  if (allow.has(normalized)) return true
  if (envBool('AUCTION_PREVIEW_ALLOW_GULUMEN_DOMAIN', true) && normalized.endsWith('@gulumen.com')) {
    return true
  }
  return false
}

export function canUseAuctionPreview(user: SessionUser | null): boolean {
  if (isAuctionPublicEnabled()) return true
  if (!isAuctionStaffPreviewEnabled()) return false
  return isAuctionPreviewEmail(user?.email)
}

/** UI / API: teljes aukció érhető el (nyilvános vagy tulajdonosi előnézet). */
export function auctionExperienceOpenForUser(user: SessionUser | null): boolean {
  return isAuctionPublicEnabled() || canUseAuctionPreview(user)
}

export async function auctionExperienceOpenForRequest(request?: Request): Promise<boolean> {
  if (isAuctionPublicEnabled()) return true
  if (!isAuctionStaffPreviewEnabled()) return false
  const session = request ? await getSession(request) : await getServerSession()
  return canUseAuctionPreview(session)
}