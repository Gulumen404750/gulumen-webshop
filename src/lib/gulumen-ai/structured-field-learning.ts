import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'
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

/** Szolgáltatófüggetlen export séma (saját AI / RAG betöltéshez). */
export const STRUCTURED_FIELD_EXPORT_SCHEMA = 'gulumen-structured-field-rules/1.1'

export type StructuredFieldLearningKind = 'manual' | 'corrected' | 'confirmed_ai'

export type StructuredFieldSignal = {
  field: string
  aiValue: string
  finalValue: string
  /** AI üresen hagyta, eladó kitöltötte közzétételkor. */
  manualOnly: boolean
  /** AI és végleges mező megegyezik (tanulás csak megerősítéssel). */
  acceptedAsIs: boolean
}

/** Tanulásba kerül-e a jel; változatlan AI mező csak „Átnéztem…” jelöléssel. */
export function structuredFieldLearningKind(
  signal: StructuredFieldSignal,
  productDataReviewConfirmed: boolean
): StructuredFieldLearningKind | null {
  if (signal.manualOnly) return 'manual'
  if (signal.acceptedAsIs) {
    return productDataReviewConfirmed ? 'confirmed_ai' : null
  }
  return 'corrected'
}

export function shouldIngestStructuredSignal(
  signal: StructuredFieldSignal,
  productDataReviewConfirmed: boolean
): boolean {
  return structuredFieldLearningKind(signal, productDataReviewConfirmed) !== null
}

function norm(v: string | undefined | null): string {
  return (v ?? '').trim().toLowerCase()
}

function aiFieldString(ai: ListingVisionSuggestion, field: string): string {
  switch (field) {
    case 'brand':
      return ai.brand ?? ''
    case 'productModel':
      return ai.productModel ?? ''
    case 'size':
      return ai.size ?? ''
    case 'conditionId':
      return ai.conditionId ?? ''
    case 'categoryNodeId':
      return ai.categoryNodeId ?? ''
    case 'colors':
      return (ai.colorIds ?? []).join(', ')
    case 'materials':
      return (ai.materials ?? []).join(', ')
    default:
      return ''
  }
}

function finalFieldString(final: FinalListingAiFields, field: string): string {
  switch (field) {
    case 'brand':
      return final.brand ?? ''
    case 'productModel':
      return final.productModel ?? ''
    case 'size':
      return final.size ?? ''
    case 'conditionId':
      return final.conditionId ?? ''
    case 'categoryNodeId':
      return final.categoryNodeId ?? ''
    case 'colors':
      return (final.colorIds ?? []).join(', ')
    case 'materials':
      return (final.materials ?? []).join(', ')
    default:
      return ''
  }
}

/**
 * Közzététel után mezőnként: javított végleges érték, kézi kitöltés, vagy változatlan elfogadás.
 * Piszkozat / üres végleges mező nem kerül be.
 */
export function collectStructuredFieldSignals(
  ai: ListingVisionSuggestion,
  final: FinalListingAiFields
): StructuredFieldSignal[] {
  const signals: StructuredFieldSignal[] = []
  for (const field of STRUCTURED_LEARN_FIELDS) {
    const finalValue = finalFieldString(final, field).trim()
    if (!finalValue) continue
    const aiValue = aiFieldString(ai, field).trim()
    const manualOnly = !norm(aiValue)
    const acceptedAsIs = Boolean(norm(aiValue) && norm(aiValue) === norm(finalValue))
    signals.push({ field, aiValue, finalValue, manualOnly, acceptedAsIs })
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

function ruleSourceTag(kind: StructuredFieldLearningKind): string {
  if (kind === 'confirmed_ai') return 'source=confirmed_ai_unchanged'
  if (kind === 'manual') return 'source=manual_final'
  return 'source=confirmed_correction'
}

function ruleBody(
  signal: StructuredFieldSignal,
  kind: StructuredFieldLearningKind,
  context: { categoryNodeId?: string; brand?: string }
) {
  return [
    'STRUCTURED_FIELD_RULE',
    `field=${signal.field}`,
    `category=${context.categoryNodeId ?? ''}`,
    `brand_ctx=${context.brand ?? ''}`,
    `ai=${signal.aiValue}`,
    `correct=${signal.finalValue}`,
    `learningKind=${kind}`,
    ruleSourceTag(kind),
  ].join('|')
}

async function listStructuredFieldRuleEntries() {
  if (!isDbConfigured()) return []
  const rows = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      status: KNOWLEDGE_STATUS.approved,
      kind: KNOWLEDGE_KIND.visionExample,
    },
    select: { id: true, metadata: true, body: true, updatedAt: true },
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
  /** „Átnéztem, a termékadatok helyesek” – változatlan AI mezőkhöz kötelező. */
  productDataReviewConfirmed?: boolean
}): Promise<{ ingested: number; skipped: number }> {
  if (!(await userMayContributeToAiTraining(input.userId))) {
    return { ingested: 0, skipped: 0 }
  }

  const productDataReviewConfirmed = input.productDataReviewConfirmed === true
  const signals = collectStructuredFieldSignals(input.aiSuggestion, input.finalFields)
  let ingested = 0
  let skipped = 0
  const brandHint = input.finalFields.brand ?? input.aiSuggestion.brand
  const categoryNodeId = input.finalFields.categoryNodeId ?? input.aiSuggestion.categoryNodeId

  for (const signal of signals) {
    const kind = structuredFieldLearningKind(signal, productDataReviewConfirmed)
    if (!kind || !isReliableStructuredSignal(signal)) {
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

    const body = ruleBody(signal, kind, { categoryNodeId, brand: brandHint })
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
        learningKind: kind,
        manualOnly: signal.manualOnly,
        acceptedAsIs: signal.acceptedAsIs,
        productDataReviewConfirmed,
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

export async function exportApprovedStructuredFieldRules() {
  const rows = await listStructuredFieldRuleEntries()
  return {
    schema: STRUCTURED_FIELD_EXPORT_SCHEMA,
    policyVersion: AI_TRAINING_POLICY_VERSION,
    exportedAt: new Date().toISOString(),
    providerAgnostic: true,
    excludesPersonalData: true,
    fields: ['brand', 'productModel', 'size', 'conditionId', 'categoryNodeId', 'colors', 'materials'],
    rules: rows.map((row) => {
      const m = (row.metadata ?? {}) as Record<string, unknown>
      return {
        id: row.id,
        field: m.field,
        finalValue: m.finalValue,
        aiValue: m.aiValue,
        learningKind: m.learningKind,
        manualOnly: m.manualOnly === true,
        acceptedAsIs: m.acceptedAsIs === true,
        productDataReviewConfirmed: m.productDataReviewConfirmed === true,
        ruleKey: m.ruleKey,
        categoryNodeId: m.categoryNodeId,
        brandHint: m.brandHint,
        body: row.body,
        updatedAt: row.updatedAt.toISOString(),
      }
    }),
  }
}