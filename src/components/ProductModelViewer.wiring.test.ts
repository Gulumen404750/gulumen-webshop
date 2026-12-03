import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductModelViewer wiring', () => {
  const src = readFileSync(join(process.cwd(), 'src/components/ProductModelViewer.tsx'), 'utf-8')

  it('renders filament swatches and applies color to all materials', () => {
    expect(src).toMatch(/MODEL_VIEWER_FILAMENT_SWATCHES/)
    expect(src).toMatch(/data-testid="model-viewer-filament-colors"/)
    expect(src).toMatch(/applyMaterialColorToAll/)
    expect(src).toMatch(/restoreOriginalBaseColors/)
    expect(src).toMatch(/role="radiogroup"/)
    expect(src).toMatch(/modelFilamentPreview/)
    expect(src).toMatch(/modelFilamentReset/)
  })

  it('keeps selectedColorHex compatibility from parent', () => {
    expect(src).toMatch(/selectedColorHex/)
    expect(src).toMatch(/filamentSelectorLocked/)
  })
})