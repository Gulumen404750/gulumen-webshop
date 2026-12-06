import type { LucideIcon } from 'lucide-react'
import {
  Bath,
  Briefcase,
  ChefHat,
  Gamepad2,
  Gift,
  Home,
  Lamp,
  LayoutGrid,
  PawPrint,
  Puzzle,
  Snowflake,
  Target,
  TreePine,
  Wrench,
  Percent,
} from 'lucide-react'
import { SHOP_DEALS_KATEGORIA_QUERY } from '@/lib/shop-deals-category'
import type { ThreeDSubcategorySlug } from '@/lib/data'

export const SHOP_ALL_CATEGORY = '' as const

const ICON_BY_SLUG: Record<ThreeDSubcategorySlug, LucideIcon> = {
  '3d-otthon': Home,
  '3d-konyha': ChefHat,
  '3d-jatek': Gamepad2,
  '3d-kert': TreePine,
  '3d-lakasdekor': Lamp,
  '3d-eszkozok': Wrench,
  '3d-kreativ': Puzzle,
  '3d-ajandek': Gift,
  '3d-kisallat': PawPrint,
  '3d-iroda': Briefcase,
  '3d-furdoszoba': Bath,
  '3d-szezonalis': Snowflake,
  '3d-hobbi': Target,
}

export function getShopCategoryIcon(slug: string): LucideIcon {
  if (!slug) return LayoutGrid
  if (slug === SHOP_DEALS_KATEGORIA_QUERY) return Percent
  return ICON_BY_SLUG[slug as ThreeDSubcategorySlug] ?? LayoutGrid
}