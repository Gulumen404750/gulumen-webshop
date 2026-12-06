import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'

export type LabScenarioId = 'corrected' | 'unchanged' | 'manual_only'

export type LabScenario = {
  id: LabScenarioId
  labelHu: string
  ai: ListingVisionSuggestion
  final: FinalListingAiFields
  imageFingerprint: string
}

export const LEARNING_LAB_SCENARIOS: Record<LabScenarioId, LabScenario> = {
  corrected: {
    id: 'corrected',
    labelHu: 'AI javítva (márka, kategória, anyag)',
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
  unchanged: {
    id: 'unchanged',
    labelHu: 'Márka változatlanul elfogadva',
    ai: {
      provider: 'lab_fixture',
      title: 'cím nem tanul',
      brand: 'Nike',
      size: '42',
      conditionId: 'good',
      categoryNodeId: 'lab-cat-shoes',
    },
    final: {
      title: 'Nike futócipő',
      brand: 'Nike',
      size: '42',
      conditionId: 'good',
      categoryNodeId: 'lab-cat-shoes',
      colorIds: ['white'],
    },
    imageFingerprint: 'lab-fp-nike-unchanged',
  },
  manual_only: {
    id: 'manual_only',
    labelHu: 'Méret kézzel kitöltve (AI üres)',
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