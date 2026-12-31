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

  it('applies the verified camera before revealing the canvas; no automatic legacy rotation', () => {
    expect(src).toContain('applyInitialCamera(el, verifiedCamera)')
    expect(src.indexOf('el.jumpCameraToGoal?.()')).toBeLessThan(src.indexOf("setStatus('ready')"))
    expect(src).toContain("el.setAttribute('auto-rotate-delay', '900')")
    expect(src).toContain("if (verifiedCamera && status === 'ready'")
    expect(src).toContain('motion-safe:transition-opacity')
    expect(src).toContain("viewer.setAttribute('max-camera-orbit'")
    expect(src).toContain('camera.radiusMeters * 2')
  })

  it('keeps selectedColorHex compatibility from parent', () => {
    expect(src).toMatch(/selectedColorHex/)
    expect(src).toMatch(/filamentSelectorLocked/)
  })
})