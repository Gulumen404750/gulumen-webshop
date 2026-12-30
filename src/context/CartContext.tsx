'use client'

import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { isAvailableCartProduct, removeUnavailableCartLines } from '@/lib/cart-availability'
import { useAuth } from './AuthContext'
import { useCatCoupon } from './CatCouponContext'
import { useSourcingDealOrders } from './SourcingDealOrdersContext'
import { useProducts } from './ProductsContext'
import { getProductById as getProductByIdFromData, getMaxQty } from '@/lib/data'
import type { Product } from '@/lib/data'
import { onLogoutCleanup } from '@/lib/logout-cleanup'
import {
  clearPersistedCart,
  loadPersistedCart,
  savePersistedCart,
  normalizeCartItem,
  type CartItem,
  type CartItemOptions,
} from '@/lib/cart-storage'
import { buildCartItemSnapshot, resolveCartLinePriceHuf } from '@/lib/cart-line'
import { defaultShopColorOptions } from '@/lib/filamentColors'

function hasOptions(opts: CartItemOptions | undefined): boolean {
  return Boolean(
    opts &&
      (opts.colorName != null || opts.colorHex != null || opts.materialName != null)
  )
}

/** Két kosár sor ugyanaz, ha productId és options (szín + anyag) is egyezik. */
function optionsEqual(a: CartItemOptions | undefined, b: CartItemOptions | undefined): boolean {
  if (a === b) return true
  if (!a || !b) return !hasOptions(a) && !hasOptions(b)
  const colorA = a.colorHex ?? a.colorName ?? ''
  const colorB = b.colorHex ?? b.colorName ?? ''
  const matA = a.materialName ?? ''
  const matB = b.materialName ?? ''
  return colorA === colorB && matA === matB
}

/** Egyezik a kosár sor (ugyanaz a termék + ugyanaz a szín/változat). */
function sameCartLine(item: CartItem, productId: string, options?: CartItemOptions): boolean {
  return item.productId === productId && optionsEqual(item.options, options)
}

function withSnapshot(
  productId: string,
  qty: number,
  options: CartItemOptions | undefined,
  product: Product
): CartItem {
  const snap = buildCartItemSnapshot(product, options)
  return {
    productId,
    qty,
    options,
    ...snap,
  }
}

/**
 * Kosár: productId + qty + options + megjelenítési snapshot (név, ár, kép).
 * A snapshot biztosítja, hogy a terméklista betöltése előtt se legyen
 * nyers ID / 0 Ft / üres kép. Élő termékadat rendereléskor felülírhatja.
 */
export type { CartItem, CartItemOptions } from '@/lib/cart-storage'

type CartContextValue = {
  items: CartItem[]
  /** productSnapshot: ha a termékoldalról hívod, add át a product-ot, így a kosárba tétel nem függ a ProductsContext betöltésétől. */
  addItem: (productId: string, qty?: number, options?: CartItemOptions, productSnapshot?: Product) => void
  removeItem: (productId: string, options?: CartItemOptions) => void
  updateQty: (productId: string, qty: number, options?: CartItemOptions) => void
  clearCart: () => void
  replaceItems: (next: CartItem[]) => void
  subtotalHuf: number
  discountHuf: number
  totalHuf: number
  isDiscountActive: boolean
  itemCount: number
  cartReady: boolean
}

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const { isLoggedIn, authChecked } = useAuth()
  const { isDiscountActive, discountPercent } = useCatCoupon()
  const { syncFromCart } = useSourcingDealOrders()
  const { getProductById: getProductByIdFromContext, productsLoaded } = useProducts()
  const [items, setItems] = useState<CartItem[]>([])
  const [mounted, setMounted] = useState(false)
  const wasLoggedInRef = useRef(false)

  const getProductById = useCallback(
    (id: string) => getProductByIdFromContext(id) ?? getProductByIdFromData(id),
    [getProductByIdFromContext]
  )

  useEffect(() => {
    setMounted(true)
    const loaded = loadPersistedCart()
    setItems(loaded)
    const sourcingItems = loaded.filter((item) => getProductById(item.productId)?.type === 'sourcing_deal')
    if (sourcingItems.length > 0) syncFromCart(sourcingItems)
  }, [syncFromCart, getProductById])

  // Check persisted carts on mount, navigation, product-ID changes and returning to the tab.
  // Never infer deletion from a stale/failed catalog fetch. The checkout API is still the final gate.
  const cartIdsKey = JSON.stringify([...new Set(items.map((item) => item.productId))].sort())
  useEffect(() => {
    if (!mounted) return
    const productIds: string[] = JSON.parse(cartIdsKey)
    if (productIds.length === 0) return
    const controller = new AbortController()
    const validate = async () => {
      try {
        const unavailable: string[] = []
        for (let offset = 0; offset < productIds.length; offset += 500) {
          const batch = productIds.slice(offset, offset + 500)
          const res = await fetch('/api/cart/validate', {
            method: 'POST', credentials: 'include', cache: 'no-store', signal: controller.signal,
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productIds: batch }),
          })
          if (!res.ok) return
          const data = await res.json()
          if (!Array.isArray(data.unavailableProductIds) || !data.unavailableProductIds.every(
            (id: unknown) => typeof id === 'string' && batch.includes(id)
          )) return
          unavailable.push(...data.unavailableProductIds)
        }
        if (!controller.signal.aborted && unavailable.length > 0) {
          setItems((prev) => removeUnavailableCartLines(prev, unavailable))
        }
      } catch {
        // Offline / server unavailable: retain the cart and retry on the next visit.
      }
    }
    void validate()
    window.addEventListener('focus', validate)
    return () => {
      controller.abort()
      window.removeEventListener('focus', validate)
    }
  }, [mounted, cartIdsKey, pathname])

  /** Régi kosár sorok (snapshot nélkül) feltöltése, ha a terméklista megérkezett. */
  useEffect(() => {
    if (!mounted || !productsLoaded) return
    setItems((prev) => {
      let changed = false
      const next = prev.map((item) => {
        const needsSnap =
          !item.name ||
          item.priceHuf == null ||
          item.priceHuf <= 0 ||
          !item.image
        if (!needsSnap) return item
        const product = getProductById(item.productId)
        if (!product) return item
        changed = true
        const snap = buildCartItemSnapshot(product, item.options)
        return {
          ...item,
          name: item.name || snap.name,
          nameEn: item.nameEn || snap.nameEn,
          nameDe: item.nameDe || snap.nameDe,
          nameRo: item.nameRo || snap.nameRo,
          priceHuf:
            item.priceHuf != null && item.priceHuf > 0 ? item.priceHuf : snap.priceHuf,
          image: item.image || snap.image,
        }
      })
      return changed ? next : prev
    })
  }, [mounted, productsLoaded, getProductById])

  useEffect(() => {
    return onLogoutCleanup(() => {
      setItems([])
      clearPersistedCart()
    })
  }, [])

  useEffect(() => {
    if (!authChecked) return
    if (wasLoggedInRef.current && !isLoggedIn) {
      setItems([])
      clearPersistedCart()
    }
    wasLoggedInRef.current = isLoggedIn
  }, [isLoggedIn, authChecked])

  useEffect(() => {
    if (mounted) savePersistedCart(items)
  }, [items, mounted])

  useEffect(() => {
    if (!mounted || !authChecked || !isLoggedIn) return
    const timer = window.setTimeout(() => {
      if (items.length === 0) {
        fetch('/api/me/cart', { method: 'DELETE', credentials: 'include' }).catch(() => {})
      } else {
        fetch('/api/me/cart', {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items }),
        }).catch(() => {})
      }
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [items, mounted, authChecked, isLoggedIn])

  const addItem = useCallback(
    (productId: string, qty = 1, options?: CartItemOptions, productSnapshot?: Product) => {
    setItems((prev) => {
      const product = productSnapshot ?? getProductById(productId)
      if (!product || !isAvailableCartProduct(product)) return prev
      const normalizedOptions = hasOptions(options) ? options : defaultShopColorOptions(product)
      const existingLine = prev.find((x) => sameCartLine(x, productId, normalizedOptions))
      const currentQty = existingLine?.qty ?? 0
      const maxAllowed = getMaxQty(product)
      const toAdd = Math.min(qty, Math.max(0, maxAllowed - currentQty))
      if (toAdd <= 0) return prev
      const i = prev.findIndex((x) => sameCartLine(x, productId, normalizedOptions))
      if (i >= 0) {
        const next = [...prev]
        const snap = buildCartItemSnapshot(product, normalizedOptions)
        next[i] = {
          ...next[i],
          ...snap,
          qty: next[i].qty + toAdd,
          options: normalizedOptions,
        }
        return next
      }
      return [...prev, withSnapshot(productId, toAdd, normalizedOptions, product)]
    })
  },
    [getProductById]
  )

  const removeItem = useCallback((productId: string, options?: CartItemOptions) => {
    setItems((prev) => {
      if (options != null && hasOptions(options)) {
        return prev.filter((x) => !sameCartLine(x, productId, options))
      }
      return prev.filter((x) => x.productId !== productId)
    })
  }, [])

  const updateQty = useCallback((productId: string, qty: number, options?: CartItemOptions) => {
    if (qty < 1) {
      setItems((prev) => {
        if (options != null && hasOptions(options)) {
          return prev.filter((x) => !sameCartLine(x, productId, options))
        }
        return prev.filter((x) => x.productId !== productId)
      })
      return
    }
    setItems((prev) =>
      prev.map((x) => (sameCartLine(x, productId, options) ? { ...x, qty } : x))
    )
  }, [])

  const clearCart = useCallback(() => {
    setItems([])
    clearPersistedCart()
    // Szerver snapshot azonnal (ne várjon a 1.5s debounce-ra)
    if (typeof window !== 'undefined') {
      fetch('/api/me/cart', { method: 'DELETE', credentials: 'include' }).catch(() => {})
    }
  }, [])

  const replaceItems = useCallback((next: CartItem[]) => {
    const normalized = next
      .map((item) => normalizeCartItem(item))
      .filter((item): item is CartItem => item != null)
    setItems(normalized)
    savePersistedCart(normalized)
  }, [])

  const { subtotalHuf, discountHuf, totalHuf, itemCount } = useMemo(() => {
    let sub = 0
    let count = 0
    for (const item of items) {
      const p = getProductById(item.productId)
      const priceHuf = resolveCartLinePriceHuf(item, p)
      sub += priceHuf * item.qty
      count += item.qty
    }
    const disc = isDiscountActive ? Math.round(sub * discountPercent) : 0
    return {
      subtotalHuf: sub,
      discountHuf: disc,
      totalHuf: sub - disc,
      itemCount: count,
    }
  }, [items, isDiscountActive, discountPercent, getProductById])

  const value: CartContextValue = {
    items,
    addItem,
    removeItem,
    updateQty,
    clearCart,
    replaceItems,
    subtotalHuf,
    discountHuf,
    totalHuf,
    isDiscountActive,
    itemCount,
    cartReady: mounted,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
