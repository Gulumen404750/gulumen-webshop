import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'

export type LabScenarioId =
  | 'corrected'
  | 'confirmed_unchanged'
  | 'unreviewed_unchanged'
  | 'manual_only'

export type LabScenario = {
  id: LabScenarioId
  labelHu: string
  ai: ListingVisionSuggestion
  final: FinalListingAiFields
  imageFingerprint: string
  /** Alapértelmezett „Átnéztem…” jelölés a labor ingest/previewhez. */
  defaultProductDataReviewConfirmed: boolean
}

const NIKE_UNCHANGED_AI: ListingVisionSuggestion = {
  provider: 'lab_fixture',
  title: 'cím nem tanul',
  brand: 'Nike',
  size: '42',
  conditionId: 'good',
  categoryNodeId: 'lab-cat-shoes',
}

const NIKE_UNCHANGED_FINAL: FinalListingAiFields = {
  title: 'Nike futócipő',
  brand: 'Nike',
  size: '42',
  conditionId: 'good',
  categoryNodeId: 'lab-cat-shoes',
  colorIds: ['white'],
}

export const LEARNING_LAB_SCENARIOS: Record<LabScenarioId, LabScenario> = {
  corrected: {
    id: 'corrected',
    labelHu: 'AI javítva (márka, kategória, anyag)',
    defaultProductDataReviewConfirmed: false,
    ai: {
      provider: 'lab_fixture',
      title: 'Fekete dzseki',
      brand: 'Ismeretlen',
      colorIds: ['brown'],
      categoryNodeId: 'lab-cat-wrong',
    },
    final: {
      title: 'Higgins női bomber M',
      description: 'nem kerül tanulásba',
      brand: 'Higgins',
      size: 'M',
      colorIds: ['black'],
      materials: ['PU műbőr'],
      categoryNodeId: 'lab-cat-bomber',
      conditionId: 'very_good',
    },
    imageFingerprint: 'lab-fp-higgins-demo',
  },
  confirmed_unchanged: {
    id: 'confirmed_unchanged',
    labelHu: 'Megerősített AI (átnezve) – Nike mezők',
    defaultProductDataReviewConfirmed: true,
    ai: NIKE_UNCHANGED_AI,
    final: NIKE_UNCHANGED_FINAL,
    imageFingerprint: 'lab-fp-nike-confirmed',
  },
  unreviewed_unchanged: {
    id: 'unreviewed_unchanged',
    labelHu: 'Átnézés nélkül közzétéve – változatlan AI nem tanul',
    defaultProductDataReviewConfirmed: false,
    ai: NIKE_UNCHANGED_AI,
    final: NIKE_UNCHANGED_FINAL,
    imageFingerprint: 'lab-fp-nike-unreviewed',
  },
  manual_only: {
    id: 'manual_only',
    labelHu: 'Méret kézzel kitöltve (AI üres)',
    defaultProductDataReviewConfirmed: false,
    ai: {
      provider: 'lab_fixture',
      title: 'Blúz',
      brand: 'Zara',
    },
    final: {
      title: 'Zara blúz',
      brand: 'Zara',
      size: 'L',
      materials: ['pamut'],
      categoryNodeId: 'lab-cat-tops',
    },
    imageFingerprint: 'lab-fp-zara-manual',
  },
}