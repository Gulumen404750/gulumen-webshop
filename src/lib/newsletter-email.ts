import { buildGulumenEmailLogoHeader } from '@/lib/email-branding'

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Hírlevél dupla opt-in megerősítő e-mail HTML. */
export function buildNewsletterConfirmEmailHtml(confirmUrl: string, baseUrl?: string): string {
  const safeUrl = escapeHtml(confirmUrl)
  return `${buildGulumenEmailLogoHeader({ baseUrl })}
<p>Köszönjük a feliratkozást! Kattints a linkre a megerősítéshez (dupla opt-in):</p>
<p><a href="${safeUrl}">Megerősítem</a></p>
<p style="color:#666;font-size:12px;">Ez a megerősítő e-mail nem marketing levél. Ha nem te kérted, hagyd figyelmen kívül.</p>`
}