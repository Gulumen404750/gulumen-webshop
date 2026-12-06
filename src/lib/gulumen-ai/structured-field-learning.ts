import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'
import { diffAiSuggestionVsFinal } from '@/lib/gulumen-ai/learning-capture'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'
import { AI_TRAINING_POLICY_VERSION, userMayContributeToAiTraining } from '@/lib/gulumen-ai/training-consent'
import { prisma, isDbConfigured } from '@/lib/prisma'

/** Tanulható strukturált mezők – nincs cím, leírás, hibák, fotó, szabad szöveg. */
export const STRUCTURED_LEARN_FIELDS = new Set([
  'brand',
  'productModel',
  'size',
  'conditionId',
  'categoryNodeId',
  'colors',
  'materials',
])

export type StructuredFieldSignal = {
  field: string
  aiValue: string
  finalValue: string
  manualOnly: boolean
}

function norm(v: string | undefined | null): string {
  return (v ?? '').trim().toLowerCase()
}

/** Csak strukturált mezők: AI-javítás vagy kézi kitöltés (AI üres). */
export function collectStructuredFieldSignals(
  ai: ListingVisionSuggestion,
  final: FinalListingAiFields
): StructuredFieldSignal[] {
  const all = diffAiSuggestionVsFinal(ai, final)
  const signals: StructuredFieldSignal[] = []
  for (const d of all) {
    if (!STRUCTURED_LEARN_FIELDS.has(d.field)) continue
    if (!norm(d.finalValue)) continue
    signals.push({
      field: d.field,
      aiValue: d.aiValue,
      finalValue: d.finalValue,
      manualOnly: !norm(d.aiValue),
    })
  }
  return signals
}

export function buildFieldRuleKey(input: {
  field: string
  imageFingerprint?: string
  categoryNodeId?: string
  brandHint?: string
}): string {
  const ctx = [
    input.field,
    input.categoryNodeId?.trim() || '_',
    input.brandHint?.trim().toLowerCase() || '_',
    input.imageFingerprint?.slice(0, 16) || '_',
  ].join('|')
  return ctx
}

function ruleBody(signal: StructuredFieldSignal, context: { categoryNodeId?: string; brand?: string }) {
  return [
    'STRUCTURED_FIELD_RULE',
    `field=${signal.field}`,
    `category=${context.categoryNodeId ?? ''}`,
    `brand_ctx=${context.brand ?? ''}`,
    `ai=${signal.aiValue}`,
    `correct=${signal.finalValue}`,
    signal.manualOnly ? 'source=manual_final' : 'source=confirmed_correction',
  ].join('|')
}

async function listStructuredFieldRuleEntries() {
  if (!isDbConfigured()) return []
  const rows = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      status: KNOWLEDGE_STATUS.approved,
      kind: KNOWLEDGE_KIND.visionExample,
    },
    select: { metadata: true, body: true },
    orderBy: { updatedAt: 'desc' },
    take: 400,
  })
  return rows.filter((r) => {
    const m = r.metadata as Record<string, unknown> | null
    return m?.structuredFieldLearning === true
  })
}

async function hasDuplicateApprovedRule(ruleKey: string, finalValue: string): Promise<boolean> {
  const rows = await listStructuredFieldRuleEntries()
  const fv = norm(finalValue)
  return rows.some((r) => {
    const m = r.metadata as Record<string, unknown> | null
    return m?.ruleKey === ruleKey && norm(String(m?.finalValue ?? '')) === fv
  })
}

async function hasConflictingApprovedRule(ruleKey: string, finalValue: string): Promise<boolean> {
  const rows = await listStructuredFieldRuleEntries()
  const fv = norm(finalValue)
  return rows.some((r) => {
    const m = r.metadata as Record<string, unknown> | null
    return m?.ruleKey === ruleKey && norm(String(m?.finalValue ?? '')) !== fv
  })
}

export function isReliableStructuredSignal(signal: StructuredFieldSignal): boolean {
  if (!norm(signal.finalValue)) return false
  if (signal.field === 'brand' && signal.finalValue.length < 2) return false
  return true
}

/**
 * Hozzájárulás + éles gyűjtés flag után megbízható minták automatikusan approved.
 * Nem blokkolja a hirdetés mentését – hívó oldalon void / háttér.
 */
export async function ingestStructuredFieldLearning(input: {
  userId: string
  aiSuggestion: ListingVisionSuggestion
  finalFields: FinalListingAiFields
  imageFingerprint?: string
}): Promise<{ ingested: number; skipped: number }> {
  if (!(await userMayContributeToAiTraining(input.userId))) {
    return { ingested: 0, skipped: 0 }
  }

  const signals = collectStructuredFieldSignals(input.aiSuggestion, input.finalFields)
  let ingested = 0
  let skipped = 0
  const brandHint = input.finalFields.brand ?? input.aiSuggestion.brand
  const categoryNodeId = input.finalFields.categoryNodeId ?? input.aiSuggestion.categoryNodeId

  for (const signal of signals) {
    if (!isReliableStructuredSignal(signal)) {
      skipped += 1
      continue
    }
    const ruleKey = buildFieldRuleKey({
      field: signal.field,
      imageFingerprint: input.imageFingerprint,
      categoryNodeId,
      brandHint,
    })
    if (await hasDuplicateApprovedRule(ruleKey, signal.finalValue)) {
      skipped += 1
      continue
    }
    if (await hasConflictingApprovedRule(ruleKey, signal.finalValue)) {
      skipped += 1
      continue
    }

    const body = ruleBody(signal, { categoryNodeId, brand: brandHint })
    const title = `Mezőszabály: ${signal.field} → ${signal.finalValue.slice(0, 60)}`
    const entry = await createKnowledgeEntry({
      kind: KNOWLEDGE_KIND.visionExample,
      status: KNOWLEDGE_STATUS.approved,
      title,
      body,
      source: KNOWLEDGE_SOURCE.sellerCorrection,
      createdByUserId: input.userId,
      metadata: {
        scopes: ['vision', 'auction'],
        structuredFieldLearning: true,
        ruleKey,
        field: signal.field,
        aiValue: signal.aiValue,
        finalValue: signal.finalValue,
        manualOnly: signal.manualOnly,
        imageFingerprint: input.imageFingerprint,
        categoryNodeId,
        brandHint,
        aiTrainingConsentVersion: AI_TRAINING_POLICY_VERSION,
        consentBasis: 'ai_training_consent',
      },
    })
    if (entry) {
      ingested += 1
      const { reindexKnowledgeEntry } = await import('@/lib/gulumen-ai/chunk-index')
      void reindexKnowledgeEntry(entry.id)
    }
  }

  return { ingested, skipped }
}

export async function getApprovedStructuredFieldRulesText(hints: {
  brand?: string
  categoryNodeId?: string
  imageFingerprint?: string
}): Promise<string> {
  if (!isDbConfigured()) return ''
  const rows = await listStructuredFieldRuleEntries()
  if (rows.length === 0) return ''
  const brand = norm(hints.brand)
  const cat = hints.categoryNodeId?.trim() ?? ''
  const fp = hints.imageFingerprint?.slice(0, 16) ?? ''
  const lines: string[] = []
  for (const row of rows) {
    const m = row.metadata as Record<string, unknown> | null
    if (!m) continue
    const ruleKey = String(m.ruleKey ?? '')
    const matches =
      (fp && ruleKey.includes(fp)) ||
      (brand && ruleKey.toLowerCase().includes(brand)) ||
      (cat && ruleKey.includes(cat)) ||
      (!brand && !cat && !fp)
    if (!matches && (brand || cat || fp)) continue
    lines.push(row.body)
    if (lines.length >= 12) break
  }
  if (lines.length === 0) return ''
  return [
    'JÓVÁHAGYOTT STRUKTURÁLT MEZŐSZABÁLYOK (kötelezően használd, ha illik a képhez – ne ellentmondj):',
    ...lines,
  ].join('\n')
}