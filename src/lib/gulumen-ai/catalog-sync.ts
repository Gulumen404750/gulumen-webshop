import { createHash } from 'crypto'
import { prisma, isDbConfigured } from '@/lib/prisma'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_STATUS,
  KNOWLEDGE_SOURCE,
} from '@/lib/gulumen-ai/knowledge'
import { reindexKnowledgeEntry, hashContent } from '@/lib/gulumen-ai/chunk-index'
import { isGulumenOwnedLearningLive } from '@/lib/gulumen-ai/training-consent'

function catalogFingerprint(rows: { id: string; updatedAt: Date; archived: boolean }[]): string {
  const payload = rows
    .filter((r) => !r.archived)
    .map((r) => `${r.id}:${r.updatedAt.toISOString()}`)
    .sort()
    .join('|')
  return createHash('sha256').update(payload).digest('hex')
}

export async function syncCatalogToKnowledge(): Promise<{
  skipped: boolean
  created: number
  updated: number
  productCount: number
}> {
  if (!isDbConfigured()) return { skipped: true, created: 0, updated: 0, productCount: 0 }
  if (!isGulumenOwnedLearningLive()) {
    return { skipped: true, created: 0, updated: 0, productCount: 0 }
  }

  const products = await prisma.product.findMany({
    where: { archived: false, active: true },
    select: {
      id: true,
      slug: true,
      sku: true,
      name: true,
      category: true,
      description_hu: true,
      aiKnowledgeBase: true,
      materials: true,
      updatedAt: true,
      archived: true,
    },
  })

  const fp = catalogFingerprint(products)
  const state = await prisma.gulumenAiCatalogSyncState.findUnique({ where: { id: 'default' } })
  if (state?.catalogFingerprint === fp) {
    return { skipped: true, created: 0, updated: 0, productCount: products.length }
  }

  let created = 0
  let updated = 0

  const existingCatalog = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      kind: KNOWLEDGE_KIND.catalogProduct,
      status: KNOWLEDGE_STATUS.approved,
    },
  })
  const existingByProductId = new Map<string, (typeof existingCatalog)[number]>()
  for (const row of existingCatalog) {
    const pid = (row.metadata as { productId?: string } | null)?.productId
    if (pid) existingByProductId.set(pid, row)
  }

  for (const p of products) {
    const body = [
      `Termék: ${p.name}`,
      p.sku ? `SKU: ${p.sku}` : '',
      `Kategória: ${p.category}`,
      p.materials.length ? `Anyagok: ${p.materials.join(', ')}` : '',
      p.aiKnowledgeBase?.trim() ? `AI tudásbázis:\n${p.aiKnowledgeBase.trim()}` : '',
      p.description_hu?.trim() ? `Leírás:\n${p.description_hu.trim().slice(0, 1500)}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    const contentHash = hashContent(body)
    const existing = existingByProductId.get(p.id)
    if (existing) {
      if (existing.contentHash === contentHash) continue
      const entry = await prisma.gulumenAiKnowledgeEntry.update({
        where: { id: existing.id },
        data: {
          body,
          contentHash,
          title: p.name,
          version: existing.version + 1,
        },
      })
      await reindexKnowledgeEntry(entry.id)
      updated++
    } else {
      const entry = await createKnowledgeEntry({
        kind: KNOWLEDGE_KIND.catalogProduct,
        status: KNOWLEDGE_STATUS.approved,
        title: p.name,
        body,
        source: KNOWLEDGE_SOURCE.catalogSync,
        metadata: {
          scopes: ['global', 'chat', 'shop'],
          productId: p.id,
          slug: p.slug,
          contentHash,
        },
      })
      await prisma.gulumenAiKnowledgeEntry.update({
        where: { id: entry.id },
        data: { contentHash },
      })
      await reindexKnowledgeEntry(entry.id)
      created++
    }
  }

  await prisma.gulumenAiCatalogSyncState.upsert({
    where: { id: 'default' },
    create: { id: 'default', catalogFingerprint: fp, lastSyncedAt: new Date(), productCount: products.length },
    update: { catalogFingerprint: fp, lastSyncedAt: new Date(), productCount: products.length },
  })

  const archivedCatalog = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: { kind: KNOWLEDGE_KIND.catalogProduct, status: KNOWLEDGE_STATUS.approved },
    select: { id: true, metadata: true },
  })
  const liveIds = new Set(products.map((p) => p.id))
  for (const row of archivedCatalog) {
    const pid = (row.metadata as { productId?: string })?.productId
    if (pid && !liveIds.has(pid)) {
      await prisma.gulumenAiKnowledgeEntry.update({
        where: { id: row.id },
        data: { status: KNOWLEDGE_STATUS.archived },
      })
    }
  }

  return { skipped: false, created, updated, productCount: products.length }
}