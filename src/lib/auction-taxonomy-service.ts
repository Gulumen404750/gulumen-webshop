import { prisma, isDbConfigured } from '@/lib/prisma'
import type { Locale } from '@/i18n/locales'
import { AUCTION_BRAND_SEED, AUCTION_TAXONOMY_SEED } from '@/lib/auction-taxonomy-seed-data'

export type TaxonomyNodeDto = {
  id: string
  parentId: string | null
  slug: string
  label: string
  sizeProfile: string | null
  children: TaxonomyNodeDto[]
}

export function labelForNode(
  node: { labelHu: string; labelEn: string; labelDe: string; labelRo: string },
  locale: Locale
): string {
  if (locale === 'de' && node.labelDe) return node.labelDe
  if (locale === 'ro' && node.labelRo) return node.labelRo
  if (locale === 'en') return node.labelEn
  return node.labelHu
}

let seedPromise: Promise<void> | null = null

export async function ensureAuctionTaxonomySeeded(): Promise<void> {
  if (!isDbConfigured()) return
  if (!seedPromise) {
    seedPromise = (async () => {
      const count = await prisma.auctionCategoryNode.count()
      if (count > 0) return
      await prisma.auctionCategoryNode.createMany({
        data: AUCTION_TAXONOMY_SEED.map((node) => ({
          id: node.id,
          parentId: node.parentId,
          slug: node.slug,
          labelHu: node.labelHu,
          labelEn: node.labelEn,
          labelDe: node.labelDe,
          labelRo: node.labelRo,
          sizeProfile: node.sizeProfile ?? null,
          sortOrder: node.sortOrder,
        })),
        skipDuplicates: true,
      })
      await prisma.auctionBrand.createMany({
        data: AUCTION_BRAND_SEED.map((name) => ({ name })),
        skipDuplicates: true,
      })
    })().catch((e) => {
      seedPromise = null
      throw e
    })
  }
  await seedPromise
}

export async function getAuctionTaxonomyTree(locale: Locale): Promise<TaxonomyNodeDto[]> {
  if (!isDbConfigured()) return []
  await ensureAuctionTaxonomySeeded()
  const rows = await prisma.auctionCategoryNode.findMany({ orderBy: [{ sortOrder: 'asc' }, { labelHu: 'asc' }] })
  const byParent = new Map<string | null, typeof rows>()
  for (const row of rows) {
    const key = row.parentId
    const list = byParent.get(key) ?? []
    list.push(row)
    byParent.set(key, list)
  }

  function build(parentId: string | null): TaxonomyNodeDto[] {
    const kids = byParent.get(parentId) ?? []
    return kids.map((row) => ({
      id: row.id,
      parentId: row.parentId,
      slug: row.slug,
      label: labelForNode(row, locale),
      sizeProfile: row.sizeProfile,
      children: build(row.id),
    }))
  }
  return build(null)
}

export async function getAuctionBrands(query?: string): Promise<string[]> {
  if (!isDbConfigured()) return AUCTION_BRAND_SEED
  await ensureAuctionTaxonomySeeded()
  const rows = await prisma.auctionBrand.findMany({
    where: query?.trim()
      ? { name: { contains: query.trim(), mode: 'insensitive' } }
      : undefined,
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    take: 80,
  })
  return rows.map((r) => r.name)
}

export async function getCategoryNodeById(id: string) {
  if (!isDbConfigured()) return null
  await ensureAuctionTaxonomySeeded()
  return prisma.auctionCategoryNode.findUnique({ where: { id } })
}

/** Breadcrumb labels from leaf to root (root first). */
export async function getCategoryBreadcrumb(nodeId: string, locale: Locale): Promise<{ id: string; label: string }[]> {
  if (!isDbConfigured()) return []
  const trail: { id: string; label: string }[] = []
  let current = await getCategoryNodeById(nodeId)
  while (current) {
    trail.unshift({ id: current.id, label: labelForNode(current, locale) })
    if (!current.parentId) break
    current = await getCategoryNodeById(current.parentId)
  }
  return trail
}

export async function resolveListingCategoryLabels(
  categoryNodeId: string | null | undefined,
  locale: Locale
): Promise<{ category: string | null; subcategory: string | null }> {
  if (!categoryNodeId) return { category: null, subcategory: null }
  const trail = await getCategoryBreadcrumb(categoryNodeId, locale)
  if (trail.length === 0) return { category: null, subcategory: null }
  return {
    category: trail[0]?.label ?? null,
    subcategory: trail[trail.length - 1]?.label ?? null,
  }
}