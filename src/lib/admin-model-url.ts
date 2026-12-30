import { isBunnyStorageHost } from '@/lib/cdn'
import { sanitizeMediaUrl } from '@/lib/sanitize-media-url'

export const MODEL_MAX_SIZE = 50 * 1024 * 1024
const MODEL_EXTENSION = /\.(glb|gltf)$/i
const MODEL_MIME_TYPES = new Set(['', 'application/octet-stream', 'model/gltf-binary', 'model/gltf+json'])
const CREDENTIAL_PARAM = /(?:access.?key|api.?key|token|password|credential|signature|secret|authorization|^sig$|^x-amz-|^x-goog-)/i

export type ProductModelUrlValidation = { ok: true; url: string } | { ok: false; error: string }
const URL_ERROR = 'Adj meg egy közvetlen, HTTPS-es .glb vagy .gltf modellhivatkozást, vagy egy /models/ alatti helyi útvonalat.'

/** Validate a public model URL; do not fetch or proxy the supplied address. */
export function validateProductModelUrl(value: string): ProductModelUrlValidation {
  const url = value.trim()
  if (!url || /[\u0000-\u0020\u007f\\]/.test(url)) return { ok: false, error: URL_ERROR }
  if (/^http:\/\//i.test(url)) {
    return { ok: false, error: 'HTTP helyett HTTPS-hivatkozás szükséges a biztonságos webshopban.' }
  }
  const relative = url.startsWith('/models/') && !url.startsWith('//')
  if (!relative && !/^https:\/\//i.test(url)) return { ok: false, error: URL_ERROR }
  try {
    const parsed = relative ? new URL(url, 'https://local-model.invalid') : new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || isBunnyStorageHost(parsed.hostname)) {
      return { ok: false, error: 'Csak nyilvános, hitelesítést nem igénylő HTTPS-modellhivatkozás használható.' }
    }
    if ([...parsed.searchParams.keys()].some((key) => CREDENTIAL_PARAM.test(key))) {
      return { ok: false, error: 'A modell URL-je nem tartalmazhat hozzáférési kulcsot vagy aláírt hitelesítési adatot.' }
    }
    const pathname = decodeURIComponent(parsed.pathname)
    if (!MODEL_EXTENSION.test(pathname) || (relative && (!pathname.startsWith('/models/') || pathname.split('/').includes('..') || pathname.includes('\\')))) {
      return { ok: false, error: URL_ERROR }
    }
    const sanitized = sanitizeMediaUrl(relative ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.href, 'persist')
    if (!sanitized) return { ok: false, error: URL_ERROR }
    return { ok: true, url: sanitized }
  } catch {
    return { ok: false, error: URL_ERROR }
  }
}

/** Existing API clients may still use an empty string to mean no model. */
export function isValidProductModelUrlOrEmpty(value: string): boolean {
  return value.trim() === '' || validateProductModelUrl(value).ok
}

/** Single-file uploader: external glTF companion resources cannot be uploaded here. */
export async function validateProductModelFile(file: File): Promise<string | null> {
  const name = file.name.trim()
  if (!MODEL_EXTENSION.test(name) || !MODEL_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Csak .glb vagy .gltf formátum tölthető fel.'
  }
  if (file.size === 0) return 'A modellfájl üres.'
  if (file.size > MODEL_MAX_SIZE) return 'A modell mérete legfeljebb 50 MB lehet.'
  if (/\.glb$/i.test(name)) {
    const header = new Uint8Array(await file.slice(0, 4).arrayBuffer())
    if (header.length !== 4 || String.fromCharCode(...header) !== 'glTF') return 'Érvénytelen GLB fájl.'
  } else {
    try {
      const model: unknown = JSON.parse(await file.text())
      if (!model || typeof model !== 'object' || !('asset' in model) || !model.asset || typeof model.asset !== 'object' || !('version' in model.asset) || model.asset.version !== '2.0') {
        return 'Érvénytelen glTF 2.0 fájl.'
      }
      // All URI resources must be embedded. Companion .bin / texture files aren't
      // handled by this upload endpoint; direct admins to an exported GLB instead.
      const pending: unknown[] = [model]
      while (pending.length) {
        const node = pending.pop()
        if (!node || typeof node !== 'object') continue
        for (const [key, val] of Object.entries(node)) {
          if (key === 'uri' && (typeof val !== 'string' || !val.startsWith('data:'))) {
            return 'A glTF külső fájlokra hivatkozik. Exportáld önálló GLB-ként.'
          }
          if (val && typeof val === 'object') pending.push(val)
        }
      }
    } catch {
      return 'Érvénytelen glTF fájl.'
    }
  }
  return null
}
