/**
 * Shared Gulumen logo / header snippets for outgoing HTML e-mails.
 */

const DEFAULT_APP_URL = 'https://gulumen.hu'

/** Absolute site origin for e-mail asset URLs (server-side). */
export function getOutgoingEmailBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_APP_URL).replace(/\/$/, '')
}

export const GULUMEN_EMAIL_LOGO_PATH = '/icon.png'

export function getGulumenEmailLogoUrl(baseUrl?: string): string {
  const base = (baseUrl ?? getOutgoingEmailBaseUrl()).replace(/\/$/, '')
  return `${base}${GULUMEN_EMAIL_LOGO_PATH}`
}

export type GulumenEmailLogoImgOptions = {
  width?: number
  height?: number
  /** Extra email-safe CSS declarations (leading semicolon optional). */
  extraStyle?: string
  baseUrl?: string
}

/** Email-client-safe logo `<img>` (Gmail, Outlook, Apple Mail). */
export function buildGulumenEmailLogoImg(options: GulumenEmailLogoImgOptions = {}): string {
  const width = options.width ?? 60
  const height = options.height ?? 60
  const src = getGulumenEmailLogoUrl(options.baseUrl)
  const baseStyle = `display:block;border:0;outline:none;text-decoration:none;height:${height}px;width:${width}px`
  const style = options.extraStyle ? `${baseStyle};${options.extraStyle.replace(/^;/, '')}` : baseStyle
  return `<img src="${src}" alt="Gulumen" width="${width}" height="${height}" style="${style}" />`
}

export type GulumenEmailLogoHeaderOptions = {
  align?: 'left' | 'center'
  paddingBottom?: string
  baseUrl?: string
}

/** Logo block for light-background customer e-mails. */
export function buildGulumenEmailLogoHeader(options: GulumenEmailLogoHeaderOptions = {}): string {
  const align = options.align ?? 'left'
  const padding = options.paddingBottom ?? '20px'
  const extra = align === 'center' ? 'margin:0 auto' : undefined
  const img = buildGulumenEmailLogoImg({
    width: 60,
    height: 60,
    extraStyle: extra,
    baseUrl: options.baseUrl,
  })
  const tdAlign = align === 'center' ? 'center' : 'left'
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="${tdAlign}" style="padding:0 0 ${padding}">${img}</td></tr></table>`
}

export type GulumenEmailDarkHeaderRowOptions = {
  padding?: string
  background?: string
  borderColor?: string
  baseUrl?: string
}

/** `<tr>…</td>` header row for dark table-based templates (abandoned cart). */
export function buildGulumenEmailDarkHeaderRow(options: GulumenEmailDarkHeaderRowOptions = {}): string {
  const padding = options.padding ?? '22px 28px'
  const background = options.background ?? '#0f172a'
  const borderColor = options.borderColor ?? '#334155'
  const homeUrl = (options.baseUrl ?? getOutgoingEmailBaseUrl()).replace(/\/$/, '')
  const img = buildGulumenEmailLogoImg({ width: 56, height: 56, baseUrl: options.baseUrl })
  return `<tr>
  <td style="padding:${padding};background:${background};border-bottom:1px solid ${borderColor}">
    <a href="${homeUrl}" style="text-decoration:none;display:inline-block;line-height:0">${img}</a>
  </td>
</tr>`
}