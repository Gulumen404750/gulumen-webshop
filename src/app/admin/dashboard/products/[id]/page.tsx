'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { categories, threeDSubcategories } from '@/lib/data'
import { ProductColorImagesEditor } from '@/components/ProductColorImagesEditor'
import { ProductMaterialsEditor } from '@/components/ProductMaterialsEditor'
import {
  getBaseColorVariant,
  normalizeColorVariants,
  serializeColorVariants,
  type ColorVariant,
} from '@/lib/filamentColors'
import { normalizeMaterials } from '@/lib/filamentMaterials'
import { buildProductGallery, normalizeImageUrls, normalizeImageUrl } from '@/lib/product-images'
import { cleanCdnUrl, cleanCdnUrls } from '@/lib/cdn'
import { UNLIMITED_STOCK_VALUE } from '@/lib/data'
import { slugifyProduct } from '@/lib/slug'
import { AdminShopVariantsEditor } from '@/components/admin/AdminShopVariantsEditor'
import { AdminBudapestDateTimeFields } from '@/components/admin/AdminBudapestDateTimeFields'
import { adminFetch } from '@/lib/admin-fetch'
import { validateProductModelFile, validateProductModelUrl } from '@/lib/admin-model-url'

type Product = {
  id: string
  slug: string
  name: string
  nameEn: string | null
  nameDe: string | null
  nameRo: string | null
  description: string
  description_hu: string | null
  description_en: string | null
  description_de: string | null
  description_ro: string | null
  aiKnowledgeBase: string | null
  condition: string
  category: string
  image: string
  images: string[]
  images360: string[]
  modelUrl: string | null
  colorImages: ColorVariant[] | Record<string, string[]> | null
  priceHuf: number
  priceEur: number
  discountPriceHuf: number | null
  discountPriceEur: number | null
  /** -1 = végtelen / üres mező; 0 = elfogyott; >0 = darabszám */
  stock: number | null
  variants: unknown
  isNew: boolean
  onSale: boolean
  active: boolean
  archived: boolean
  saleStartAt: string | null
  saleEndAt: string | null
  isColorable: boolean
  type: string
  sourcingEnabled: boolean
  dealStartAt: string | null
  dealEndAt: string | null
  previewFrom: string | null
  maxOrders: number | null
  sortOrder: number | null
  sku: string | null
  materials: string[]
}

export default function AdminProductEditPage() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string
  const isNew = id === 'new'
  const [product, setProduct] = useState<Partial<Product> | null>(
    isNew ? { category: '3d-konyha', slug: '', stock: null, colorImages: [], sku: '', materials: ['PLA'] } : null
  )
  /** Készlet mező szöveges értéke (üres = végtelen). */
  const [stockInput, setStockInput] = useState('')
  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [slugTouched, setSlugTouched] = useState(false)
  const [skuGenerating, setSkuGenerating] = useState(false)
  const [saleDateError, setSaleDateError] = useState<string | null>(null)
  // undefined = untouched (omit from PATCH), null = explicit unlink, string = edited URL.
  const [modelUrlDraft, setModelUrlDraft] = useState<string | null | undefined>(undefined)
  const [modelError, setModelError] = useState<string | null>(null)
  const [modelUploading, setModelUploading] = useState(false)
  const modelUploadRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setModelUrlDraft(undefined)
    setModelError(null)
    setModelUploading(false)
    return () => modelUploadRef.current?.abort()
  }, [id])

  const uploadModel = async (file: File) => {
    if (modelUploadRef.current || saving) return
    const controller = new AbortController()
    modelUploadRef.current = controller
    setModelUploading(true)
    setModelError(null)
    try {
      const validationError = await validateProductModelFile(file)
      if (controller.signal.aborted) return
      if (validationError) {
        setModelError(validationError)
        return
      }
      const formData = new FormData()
      formData.set('file', file)
      const response = await adminFetch('/api/admin/upload-model', {
        method: 'POST',
        credentials: 'include',
        body: formData,
        signal: controller.signal,
      })
      const data = await response.json().catch(() => ({}))
      if (controller.signal.aborted) return
      if (!response.ok || data.success !== true || typeof data.url !== 'string') {
        if (response.status === 401) setModelError('Nincs jogosultság. Jelentkezz be újra.')
        else if (response.status === 403) setModelError('A modellfeltöltéshez nincs jogosultság, vagy a munkamenet lejárt.')
        else setModelError(typeof data.error === 'string' ? data.error : 'A modell feltöltése sikertelen.')
        return
      }
      const validated = validateProductModelUrl(data.url)
      if (!validated.ok) {
        setModelError('A feltöltés nem adott érvényes, nyilvános modellhivatkozást.')
        return
      }
      // Do not change the existing association until a successful upload and explicit save.
      setModelUrlDraft(validated.url)
    } catch {
      if (!controller.signal.aborted) setModelError('A modell feltöltése sikertelen. Ellenőrizd a fájlt és a hálózati kapcsolatot.')
    } finally {
      if (modelUploadRef.current === controller) {
        modelUploadRef.current = null
        if (!controller.signal.aborted) setModelUploading(false)
      }
    }
  }

  useEffect(() => {
    if (isNew) return
    setLoading(true)
    fetch(`/api/admin/products/${id}`, { credentials: 'include' })
      .then((r) => {
        if (r.status === 401) {
          setMessage({ type: 'error', text: 'Nincs jogosultság. Jelentkezz be: Admin belépés (API kulcs).' })
          return {}
        }
        if (r.status === 503) {
          setMessage({ type: 'error', text: 'Adatbázis nincs beállítva (DATABASE_URL a Railway-en).' })
          return {}
        }
        return r.json()
      })
      .then((data: { product?: Product }) => {
        if (data.product) {
          const stock = data.product.stock
          const unlimited = stock == null || stock < 0
          setStockInput(unlimited ? '' : String(stock))
          const image = cleanCdnUrl(data.product.image)
          const images = cleanCdnUrls(
            buildProductGallery(data.product.image, data.product.images)
          )
          const colorImages = normalizeColorVariants(data.product.colorImages).map((v) => ({
            ...v,
            images: cleanCdnUrls(v.images),
          }))
          setProduct({
            ...data.product,
            stock: unlimited ? null : stock,
            image,
            images,
            images360: cleanCdnUrls(data.product.images360),
            colorImages,
          })
        }
      })
      .catch(() => setMessage({ type: 'error', text: 'Hálózati hiba.' }))
      .finally(() => setLoading(false))
  }, [id, isNew])

  const resolveStockForSave = (): number => {
    const trimmed = stockInput.trim()
    if (!trimmed) return UNLIMITED_STOCK_VALUE
    const n = Number(trimmed)
    if (!Number.isFinite(n) || n < 0) return UNLIMITED_STOCK_VALUE
    return Math.floor(n)
  }

  const reloadProduct = async () => {
    if (isNew) return
    const res = await fetch(`/api/admin/products/${id}`, { credentials: 'include' })
    const data: { product?: Product } = await res.json().catch(() => ({}))
    if (data.product) {
      const stock = data.product.stock
      const unlimited = stock == null || stock < 0
      setStockInput(unlimited ? '' : String(stock))
      setProduct((prev) => ({
        ...prev,
        ...data.product,
        stock: unlimited ? null : stock,
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!product || modelUploadRef.current) return
    let modelUrlForSave: string | null | undefined
    if (modelUrlDraft === null) modelUrlForSave = null
    else if (modelUrlDraft !== undefined) {
      const raw = modelUrlDraft.trim()
      if (!raw && !product.modelUrl) modelUrlForSave = undefined
      else {
        const validated = validateProductModelUrl(raw)
        if (!validated.ok) {
          setModelError(!raw ? 'A meglévő modell eltávolításához használd a Hozzárendelés eltávolítása gombot.' : validated.error)
          setMessage({ type: 'error', text: 'Ellenőrizd a 3D modell hivatkozását.' })
          return
        }
        modelUrlForSave = validated.url
      }
    }
    if (saleDateError) {
      setMessage({ type: 'error', text: saleDateError })
      return
    }
    if (product.onSale && product.type !== 'sourcing_deal') {
      if (product.discountPriceHuf == null) {
        setMessage({ type: 'error', text: 'Akciós ár megadása kötelező, ha az Akciós be van kapcsolva.' })
        return
      }
      if (product.saleStartAt && product.saleEndAt) {
        if (new Date(product.saleEndAt).getTime() <= new Date(product.saleStartAt).getTime()) {
          setMessage({ type: 'error', text: 'Az akció vége későbbi legyen, mint a kezdete (Budapest idő).' })
          return
        }
      }
    }
    setSaving(true)
    setMessage(null)
    try {
      const url = isNew ? '/api/admin/products' : `/api/admin/products/${id}`
      const method = isNew ? 'POST' : 'PATCH'
      const colorVariants = serializeColorVariants(
        normalizeColorVariants(product.colorImages).map((v) => ({
          ...v,
          images: cleanCdnUrls(v.images),
        }))
      )
      // Egyszínű (nincs színvariáció): product.images. Színes: alaptermék / első szín galériája.
      const baseVariant = getBaseColorVariant(colorVariants)
      const cleanedImages =
        colorVariants.length === 0
          ? cleanCdnUrls(normalizeImageUrls(product.images))
          : baseVariant?.images?.length
            ? cleanCdnUrls(baseVariant.images)
            : cleanCdnUrls(
                colorVariants.find((v) => v.images.length > 0)?.images ??
                  normalizeImageUrls(product.images)
              )
      const mainImage = cleanCdnUrl(
        normalizeImageUrl(cleanedImages[0] || product.image || '')
      )
      const gallery = buildProductGallery(mainImage, cleanedImages)
      const stock = resolveStockForSave()
      const body = isNew
        ? {
            slug: product.slug || '',
            name: product.name || '',
            nameEn: product.nameEn || undefined,
            nameDe: product.nameDe || undefined,
            nameRo: product.nameRo || undefined,
            description_hu: product.description_hu ?? product.description ?? '',
            description_en: product.description_en ?? product.description ?? '',
            description_de: product.description_de ?? product.description ?? '',
            description_ro: product.description_ro ?? product.description ?? '',
            aiKnowledgeBase: product.aiKnowledgeBase?.trim() || null,
            condition: product.condition || 'Új',
            category: product.category || '3d-konyha',
            image: mainImage,
            images: gallery,
            images360: cleanCdnUrls(normalizeImageUrls(product.images360)),
            ...(typeof modelUrlForSave === 'string' && { modelUrl: modelUrlForSave }),
            colorImages: colorVariants.length > 0 ? colorVariants : null,
            priceHuf: product.priceHuf ?? 0,
            priceEur: product.priceEur ?? 0,
            discountPriceHuf: product.discountPriceHuf ?? null,
            discountPriceEur: product.discountPriceEur ?? null,
            stock,
            isNew: product.isNew ?? false,
            onSale: product.onSale ?? false,
            active: product.active ?? true,
            archived: product.archived ?? false,
            saleStartAt: product.saleStartAt || null,
            saleEndAt: product.saleEndAt || null,
            isColorable: product.isColorable ?? false,
            type: product.type || 'stock',
            sourcingEnabled: product.sourcingEnabled ?? false,
            dealStartAt: product.dealStartAt || null,
            dealEndAt: product.dealEndAt || null,
            previewFrom: product.previewFrom || null,
            maxOrders: product.maxOrders ?? null,
            sortOrder: product.sortOrder ?? undefined,
            sku: product.sku?.trim() || undefined,
            materials: normalizeMaterials(product.materials),
          }
        : {
            ...(product.name && { name: product.name }),
            nameEn: product.nameEn ?? undefined,
            nameDe: product.nameDe ?? undefined,
            nameRo: product.nameRo ?? undefined,
            description_hu: product.description_hu ?? product.description ?? '',
            description_en: product.description_en ?? product.description ?? '',
            description_de: product.description_de ?? product.description ?? '',
            description_ro: product.description_ro ?? product.description ?? '',
            aiKnowledgeBase: product.aiKnowledgeBase?.trim() || null,
            condition: product.condition ?? 'Új',
            category: product.category ?? '3d-konyha',
            image: mainImage,
            images: gallery,
            images360: cleanCdnUrls(normalizeImageUrls(product.images360)),
            ...(modelUrlForSave !== undefined && { modelUrl: modelUrlForSave }),
            colorImages: colorVariants.length > 0 ? colorVariants : null,
            priceHuf: product.priceHuf ?? 0,
            priceEur: product.priceEur ?? 0,
            discountPriceHuf: product.discountPriceHuf ?? null,
            discountPriceEur: product.discountPriceEur ?? null,
            stock,
            isNew: product.isNew ?? false,
            onSale: product.onSale ?? false,
            active: product.active ?? true,
            archived: product.archived ?? false,
            saleStartAt: product.saleStartAt || null,
            saleEndAt: product.saleEndAt || null,
            isColorable: product.isColorable ?? false,
            type: product.type || 'stock',
            sourcingEnabled: product.sourcingEnabled ?? false,
            dealStartAt: product.dealStartAt || null,
            dealEndAt: product.dealEndAt || null,
            previewFrom: product.previewFrom || null,
            maxOrders: product.maxOrders ?? null,
            sortOrder: product.sortOrder ?? undefined,
            sku: product.sku?.trim() || null,
            materials: normalizeMaterials(product.materials),
          }
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (res.status === 401) {
          setMessage({ type: 'error', text: 'Nincs jogosultság. Jelentkezz be újra az admin kulccsal.' })
          return
        }
        if (res.status === 503) {
          setMessage({ type: 'error', text: 'Adatbázis nincs beállítva (DATABASE_URL).' })
          return
        }
        const detail =
          data?.details?.fieldErrors &&
          Object.values(data.details.fieldErrors as Record<string, string[]>)
            .flat()
            .join(' ')
        setMessage({ type: 'error', text: detail || data?.error || 'Hiba történt' })
        return
      }
      if (isNew && data.product) {
        setMessage({ type: 'ok', text: 'Termék létrehozva.' })
        setTimeout(() => router.push(`/admin/dashboard/products/${data.product.id}`), 800)
        return
      }
      await reloadProduct()
      setModelUrlDraft(undefined)
      setModelError(null)
      setMessage({ type: 'ok', text: 'Mentve.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-muted">Betöltés…</p>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/admin/dashboard/products" className="text-muted hover:text-foreground">
          ← Termékek
        </Link>
        <h1 className="text-2xl font-heading font-bold text-foreground">
          {isNew ? 'Új termék' : 'Termék szerkesztése'}
        </h1>
      </div>

      {message && (
        <p className={message.type === 'ok' ? 'text-green-600' : 'text-red-600'}>
          {message.text}
        </p>
      )}

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Slug *</label>
            <input
              value={product?.slug ?? ''}
              onChange={(e) => {
                setSlugTouched(true)
                setProduct((p) => ({ ...p, slug: slugifyProduct(e.target.value) || e.target.value }))
              }}
              required
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
            <p className="mt-1 text-xs text-muted">
              URL-azonosító: csak a–z, 0–9 és kötőjel. Ékezetek automatikusan átíródnak (pl. Madáretető → madareteto).
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Kategória</label>
            <div className="space-y-2">
              <select
                value={product?.category?.startsWith('3d-') ? '3d-nyomtatott' : (product?.category || '3d-konyha')}
                onChange={(e) => {
                  const main = e.target.value
                  if (main !== '3d-nyomtatott') setProduct((p) => ({ ...p, category: main }))
                  else setProduct((p) => ({ ...p, category: '3d-konyha' }))
                }}
                className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
              {(product?.category?.startsWith('3d-') || (product?.category || '3d-konyha') === '3d-nyomtatott') && (
                <select
                  value={product?.category?.startsWith('3d-') ? product.category : '3d-konyha'}
                  onChange={(e) => setProduct((p) => ({ ...p, category: e.target.value }))}
                  className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
                >
                  {threeDSubcategories.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.icon} {s.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">SKU / belső termékkód</label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={product?.sku ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, sku: e.target.value.toUpperCase() }))}
              maxLength={50}
              placeholder="GUL-0000001454"
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 font-mono text-foreground"
            />
            <button
              type="button"
              disabled={skuGenerating}
              onClick={async () => {
                setSkuGenerating(true)
                setMessage(null)
                try {
                  const res = await fetch('/api/admin/products/next-sku', { credentials: 'include' })
                  const data = await res.json().catch(() => ({}))
                  if (!res.ok || typeof data.sku !== 'string') {
                    setMessage({ type: 'error', text: data?.error || 'SKU generálás sikertelen.' })
                    return
                  }
                  setProduct((p) => ({ ...p, sku: data.sku }))
                } catch {
                  setMessage({ type: 'error', text: 'SKU generálás sikertelen.' })
                } finally {
                  setSkuGenerating(false)
                }
              }}
              className="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2 text-sm hover:bg-[var(--border)]/40 disabled:opacity-50"
            >
              {skuGenerating ? 'Generálás…' : 'Generálás'}
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            Csak az admin és a gyártási / AI háttér látja. A webshop vásárlói oldalain nem jelenik meg.
            Új terméknél üresen hagyva automatikusan létrejön (pl. GUL-0000001454).
          </p>
        </div>

        <ProductMaterialsEditor
          value={product?.materials}
          required={(product?.category ?? '').startsWith('3d-')}
          onChange={(materials) => setProduct((p) => ({ ...p, materials }))}
        />

        <div>
          <label className="block text-sm font-medium mb-1">Név (HU) *</label>
          <input
            value={product?.name ?? ''}
            onChange={(e) => {
              const name = e.target.value
              setProduct((p) => ({
                ...p,
                name,
                ...(isNew && !slugTouched ? { slug: slugifyProduct(name) } : {}),
              }))
            }}
            required
            className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium mb-1">Név (EN)</label>
            <input
              value={product?.nameEn ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, nameEn: e.target.value || null }))}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Név (DE)</label>
            <input
              value={product?.nameDe ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, nameDe: e.target.value || null }))}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Név (RO)</label>
            <input
              value={product?.nameRo ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, nameRo: e.target.value || null }))}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
        </div>

        {(product?.name ?? '').trim() && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border border-[var(--border)] bg-[var(--border)]/20">
            <span className="text-sm font-medium text-foreground">AI fordítás (nevek):</span>
            <p className="text-xs text-muted">A magyar név alapján kitölti az EN, RO, DE mezőket (új terméknél csak a űrlapot; mentett terméknél opcionálisan felülírás).</p>
            <button
              type="button"
              onClick={async () => {
                setMessage(null)
                try {
                  if (isNew) {
                    const res = await fetch('/api/admin/translate-draft', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ type: 'names', text: (product?.name ?? '').trim() }),
                    })
                    const data = await res.json().catch(() => ({}))
                    if (res.ok && (data.nameEn != null || data.nameDe != null || data.nameRo != null)) {
                      setProduct((p) => (p ? {
                        ...p,
                        nameEn: data.nameEn ?? p.nameEn ?? '',
                        nameDe: data.nameDe ?? p.nameDe ?? '',
                        nameRo: data.nameRo ?? p.nameRo ?? '',
                      } : p))
                      setMessage({ type: 'ok', text: 'Névfordítás kész (űrlap).' })
                    } else {
                      setMessage({ type: 'error', text: data?.error || 'Fordítás sikertelen.' })
                    }
                  } else {
                    const res = await fetch(`/api/admin/products/${id}/translate-names`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ overwriteExisting: false }),
                    })
                    const data = await res.json().catch(() => ({}))
                    if (res.ok && data.product) {
                      setProduct((p) => (p ? {
                        ...p,
                        nameEn: data.product.nameEn ?? '',
                        nameDe: data.product.nameDe ?? '',
                        nameRo: data.product.nameRo ?? '',
                      } : p))
                      setMessage({ type: 'ok', text: data.message || 'Névfordítás kész.' })
                    } else {
                      setMessage({ type: 'error', text: data?.error || 'Fordítás sikertelen.' })
                    }
                  }
                } catch {
                  setMessage({ type: 'error', text: 'Hálózati hiba.' })
                }
              }}
              className="rounded-lg bg-accent/90 text-white px-4 py-2 text-sm font-medium hover:opacity-90"
            >
              AI fordítás nevek (EN, RO, DE)
            </button>
            {!isNew && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm('Felülírod a meglévő EN, RO, DE neveket?')) return
                  setMessage(null)
                  try {
                    const res = await fetch(`/api/admin/products/${id}/translate-names`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ overwriteExisting: true }),
                    })
                    const data = await res.json().catch(() => ({}))
                    if (res.ok && data.product) {
                      setProduct((p) => (p ? {
                        ...p,
                        nameEn: data.product.nameEn ?? '',
                        nameDe: data.product.nameDe ?? '',
                        nameRo: data.product.nameRo ?? '',
                      } : p))
                      setMessage({ type: 'ok', text: data.message || 'Névfordítás felülírva.' })
                    } else {
                      setMessage({ type: 'error', text: data?.error || 'Fordítás sikertelen.' })
                    }
                  } catch {
                    setMessage({ type: 'error', text: 'Hálózati hiba.' })
                  }
                }}
                className="rounded-lg border border-amber-500/60 text-amber-700 dark:text-amber-400 px-4 py-2 text-sm font-medium hover:bg-amber-500/10"
              >
                AI fordítás nevek (felülírás)
              </button>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Leírás (HU)</label>
            <textarea
              value={product?.description_hu ?? product?.description ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, description_hu: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Leírás (EN) – fallback</label>
            <textarea
              value={product?.description_en ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, description_en: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Leírás (DE)</label>
            <textarea
              value={product?.description_de ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, description_de: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Leírás (RO)</label>
            <textarea
              value={product?.description_ro ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, description_ro: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              AI Tudásbázis / Termékspecifikációk (HU)
            </label>
            <textarea
              value={product?.aiKnowledgeBase ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, aiKnowledgeBase: e.target.value }))}
              rows={8}
              placeholder="Anyaghasználat, tisztítás, méretek, használat, GYIK…"
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
            <p className="mt-1.5 text-xs text-muted">
              Itt adhatsz meg részletes adatokat a termékről (anyaghasználat, tisztítás, méretek, használat, GYIK).
              Árat és akciót NE írj ide, mert az AI mindig automatikusan az adatbázisban lévő éles árat látja!
              Elég magyarul beírnod, az AI a vásárló nyelvén fog válaszolni.
            </p>
          </div>
        </div>

        {(product?.description_hu ?? product?.description ?? '').trim() && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border border-[var(--border)] bg-[var(--border)]/20">
            <span className="text-sm font-medium text-foreground">AI fordítás (leírás):</span>
            <p className="text-xs text-muted">A magyar leírás alapján kitölti az EN, RO, DE mezőket (új terméknél csak a űrlapot; mentett terméknél opcionálisan felülírás).</p>
            <button
              type="button"
              onClick={async () => {
                setMessage(null)
                const huText = (product?.description_hu ?? product?.description ?? '').trim()
                try {
                  if (isNew) {
                    const res = await fetch('/api/admin/translate-draft', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ type: 'description', text: huText }),
                    })
                    const data = await res.json().catch(() => ({}))
                    if (res.ok && (data.descriptionEn != null || data.descriptionDe != null || data.descriptionRo != null)) {
                      setProduct((p) => (p ? {
                        ...p,
                        description_en: data.descriptionEn ?? p.description_en ?? '',
                        description_de: data.descriptionDe ?? p.description_de ?? '',
                        description_ro: data.descriptionRo ?? p.description_ro ?? '',
                      } : p))
                      setMessage({ type: 'ok', text: 'Leírás fordítás kész (űrlap).' })
                    } else {
                      setMessage({ type: 'error', text: data?.error || 'Fordítás sikertelen.' })
                    }
                  } else {
                    const res = await fetch(`/api/admin/products/${id}/translate`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ overwriteExisting: false }),
                    })
                    const data = await res.json().catch(() => ({}))
                    if (res.ok && data.product) {
                      setProduct((p) => (p ? {
                        ...p,
                        description_en: data.product.description_en ?? p.description_en,
                        description_de: data.product.description_de ?? p.description_de,
                        description_ro: data.product.description_ro ?? p.description_ro,
                      } : p))
                      setMessage({ type: 'ok', text: data.message || 'Fordítás kész.' })
                    } else {
                      setMessage({ type: 'error', text: data?.error || 'Fordítás sikertelen.' })
                    }
                  }
                } catch {
                  setMessage({ type: 'error', text: 'Hálózati hiba.' })
                }
              }}
              className="rounded-lg bg-accent/90 text-white px-4 py-2 text-sm font-medium hover:opacity-90"
            >
              AI fordítás (EN, RO, DE)
            </button>
            {!isNew && (
              <button
                type="button"
                onClick={async () => {
                  if (!confirm('Felülírod a meglévő EN, RO, DE szövegeket?')) return
                  setMessage(null)
                  try {
                    const res = await fetch(`/api/admin/products/${id}/translate`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ overwriteExisting: true }),
                    })
                    const data = await res.json().catch(() => ({}))
                    if (res.ok && data.product) {
                      setProduct((p) => (p ? {
                        ...p,
                        description_en: data.product.description_en ?? '',
                        description_de: data.product.description_de ?? '',
                        description_ro: data.product.description_ro ?? '',
                      } : p))
                      setMessage({ type: 'ok', text: data.message || 'Fordítás felülírva.' })
                    } else {
                      setMessage({ type: 'error', text: data?.error || 'Fordítás sikertelen.' })
                    }
                  } catch {
                    setMessage({ type: 'error', text: 'Hálózati hiba.' })
                  }
                }}
                className="rounded-lg border border-amber-500/60 text-amber-700 dark:text-amber-400 px-4 py-2 text-sm font-medium hover:bg-amber-500/10"
              >
                AI fordítás (felülírás)
              </button>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Ár (Ft) *</label>
            <input
              type="number"
              value={product?.priceHuf ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, priceHuf: Number(e.target.value) || 0 }))}
              required
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Akciós ár (Ft)</label>
            <input
              type="number"
              value={product?.discountPriceHuf ?? ''}
              onChange={(e) => setProduct((p) => ({ ...p, discountPriceHuf: e.target.value ? Number(e.target.value) : null }))}
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Készlet</label>
            <input
              type="number"
              min={0}
              value={stockInput}
              onChange={(e) => {
                const v = e.target.value
                setStockInput(v)
                if (!v.trim()) {
                  setProduct((p) => ({ ...p, stock: null }))
                  return
                }
                const n = Number(v)
                setProduct((p) => ({
                  ...p,
                  stock: Number.isFinite(n) && n >= 0 ? Math.floor(n) : null,
                }))
              }}
              placeholder="Üres = végtelen / készleten"
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
            <p className="mt-1 text-xs text-muted">
              Hagyd üresen → „Készleten” (végtelen). Szám megadása → pontos darabszám (a vásárlás csökkenti).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={product?.active ?? true}
              onChange={(e) => setProduct((p) => ({ ...p, active: e.target.checked }))}
              className="rounded border-[var(--border)]"
            />
            Aktív
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={product?.archived ?? false}
              onChange={(e) => setProduct((p) => ({ ...p, archived: e.target.checked, active: e.target.checked ? false : (p?.active ?? true) }))}
              className="rounded border-[var(--border)]"
            />
            Archivált
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={product?.isNew ?? false}
              onChange={(e) => setProduct((p) => ({ ...p, isNew: e.target.checked }))}
              className="rounded border-[var(--border)]"
            />
            Újdonság
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={product?.onSale ?? false}
              onChange={(e) => setProduct((p) => ({ ...p, onSale: e.target.checked }))}
              className="rounded border-[var(--border)]"
            />
            Akciós
          </label>
        </div>

        {product?.onSale && product?.type !== 'sourcing_deal' && (
          <div className="grid gap-4 sm:grid-cols-2 border-t border-[var(--border)] pt-4">
            <AdminBudapestDateTimeFields
              idPrefix="sale-start"
              label="Akció kezdete"
              valueIso={product?.saleStartAt ?? null}
              onChangeIso={(iso) => setProduct((p) => ({ ...p, saleStartAt: iso }))}
              onFieldError={(msg) => setSaleDateError(msg)}
            />
            <AdminBudapestDateTimeFields
              idPrefix="sale-end"
              label="Akció vége"
              valueIso={product?.saleEndAt ?? null}
              onChangeIso={(iso) => setProduct((p) => ({ ...p, saleEndAt: iso }))}
              onFieldError={(msg) => setSaleDateError(msg)}
            />
          </div>
        )}

        <ProductColorImagesEditor
          value={normalizeColorVariants(product?.colorImages)}
          productImages={product?.images ?? []}
          onChange={({ colorImages, productImages, image }) =>
            setProduct((p) =>
              p
                ? {
                    ...p,
                    colorImages,
                    images: productImages,
                    image: image || productImages[0] || '',
                  }
                : p
            )
          }
        />

        <fieldset className="space-y-3 rounded-lg border border-[var(--border)] p-4" data-testid="admin-product-model-editor" disabled={saving || modelUploading}>
          <legend className="px-1 text-sm font-medium">3D modell (GLB)</legend>
          <p className="text-sm text-muted">
            Csak jóváhagyott, nyilvánosan megjeleníthető, optimalizált vizuális modellt használj.
            Az eredeti STL/3MF vagy szeletelt nyomtatófájl nem való ide.
          </p>
          <div>
            <label htmlFor="admin-model-url" className="mb-1 block text-sm font-medium">3D modell URL</label>
            <input
              id="admin-model-url"
              value={modelUrlDraft === undefined ? product?.modelUrl ?? '' : modelUrlDraft ?? ''}
              onChange={(e) => {
                setModelUrlDraft(e.target.value)
                const candidate = e.target.value.trim()
                const validation = candidate ? validateProductModelUrl(candidate) : null
                setModelError(validation && !validation.ok ? validation.error : null)
              }}
              placeholder="https://…/modell.glb"
              aria-invalid={Boolean(modelError)}
              aria-describedby="admin-model-hint"
              className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-foreground"
            />
            <p id="admin-model-hint" className="mt-1 text-xs text-muted">
              Közvetlen, hozzáférési kulcs nélküli HTTPS-es GLB/glTF hivatkozás vagy /models/ útvonal.
              A modell nyilvánosan elérhető lesz; a gazdagépnek engednie kell a böngészős betöltést.
            </p>
            {product?.modelUrl && modelUrlDraft !== undefined && (
              <p className="mt-1 break-all text-xs text-muted">Jelenleg mentett modell: {product.modelUrl}</p>
            )}
          </div>
          <div>
            <label htmlFor="admin-model-file" className="mb-1 block text-sm font-medium">3D modell feltöltése</label>
            <input
              id="admin-model-file"
              type="file"
              accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void uploadModel(file)
              }}
              className="w-full text-sm file:mr-3 file:rounded-md file:border file:border-[var(--border)] file:bg-background file:px-3 file:py-2 file:text-foreground"
            />
            <p className="mt-1 text-xs text-muted">Maximum 50 MB. Egyetlen, önálló GLB vagy beágyazott erőforrású glTF fájl. A GLB ajánlott.</p>
          </div>
          {modelUploading && <p role="status" className="text-sm text-muted">Modell feltöltése…</p>}
          {modelError && <p role="alert" className="text-sm text-red-600">{modelError}</p>}
          {modelUrlDraft !== null && (product?.modelUrl || modelUrlDraft) && (
            <button
              type="button"
              onClick={() => {
                setModelUrlDraft(null)
                setModelError(null)
              }}
              className="rounded-lg border border-red-500/50 px-3 py-2 text-sm text-red-600 hover:bg-red-500/10"
            >
              Hozzárendelés eltávolítása
            </button>
          )}
          {modelUrlDraft !== undefined && (
            <div className="flex flex-wrap items-center gap-3">
              <p role="status" className="text-xs text-muted">
                {modelUrlDraft === null ? 'Mentéskor a hozzárendelés megszűnik; a tárolt fájl nem törlődik.' : 'A módosítás a termék mentésekor lép érvénybe.'}
              </p>
              <button type="button" className="text-sm underline" onClick={() => {
                setModelUrlDraft(undefined)
                setModelError(null)
              }}>Modellmódosítás visszavonása</button>
            </div>
          )}
        </fieldset>

        <div className="flex gap-4 pt-4">
          <button
            type="submit"
            disabled={saving || modelUploading}
            className="rounded-lg bg-accent px-4 py-2 text-white font-medium hover:opacity-90 disabled:opacity-60"
          >
            {saving ? 'Mentés…' : 'Mentés'}
          </button>
          {!isNew && (
            <>
              <Link
                href="/admin/dashboard/products"
                className="rounded-lg border border-[var(--border)] px-4 py-2 font-medium hover:bg-[var(--border)]"
              >
                Mégse
              </Link>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm('Törlöd ezt a terméket? Ez visszavonhatatlan.')) return
                  setSaving(true)
                  try {
                    const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE', credentials: 'include' })
                    if (res.ok) {
                      router.push('/admin/dashboard/products')
                      router.refresh()
                    } else {
                      const d = await res.json().catch(() => ({}))
                      setMessage({ type: 'error', text: d?.error || 'Törlés sikertelen.' })
                    }
                  } catch {
                    setMessage({ type: 'error', text: 'Hálózati hiba.' })
                  } finally {
                    setSaving(false)
                  }
                }}
                disabled={saving}
                className="rounded-lg border border-red-500/50 px-4 py-2 text-red-600 font-medium hover:bg-red-500/10 disabled:opacity-60"
              >
                Termék törlése
              </button>
            </>
          )}
        </div>
      </form>
      <AdminShopVariantsEditor productId={id} />
    </div>
  )
}
