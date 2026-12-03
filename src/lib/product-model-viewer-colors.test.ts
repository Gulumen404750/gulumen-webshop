import { describe, expect, it, vi } from 'vitest'
import {
  MODEL_VIEWER_FILAMENT_SWATCHES,
  applyMaterialColorToAll,
  captureOriginalBaseColors,
  findSwatchByHex,
  restoreOriginalBaseColors,
  type ModelViewerMaterial,
} from './product-model-viewer-colors'

describe('product model viewer filament colors', () => {
  it('includes the required storefront swatches in Hungarian', () => {
    const names = MODEL_VIEWER_FILAMENT_SWATCHES.map((s) => s.name)
    expect(names).toEqual(
      expect.arrayContaining(['Zöld', 'Barna', 'Fekete', 'Fehér', 'Piros', 'Kék', 'Szürke', 'Arany', 'Narancs'])
    )
    expect(MODEL_VIEWER_FILAMENT_SWATCHES).toHaveLength(9)
  })

  it('finds swatch by hex case-insensitively', () => {
    expect(findSwatchByHex('#16A34A')?.id).toBe('green')
    expect(findSwatchByHex('invalid')).toBeUndefined()
  })

  it('applies base color to every material with pbrMetallicRoughness', () => {
    const setA = vi.fn()
    const setB = vi.fn()
    const materials: ModelViewerMaterial[] = [
      { pbrMetallicRoughness: { setBaseColorFactor: setA } },
      { pbrMetallicRoughness: { setBaseColorFactor: setB } },
      {},
    ]
    applyMaterialColorToAll(materials, '#c41e3a')
    expect(setA).toHaveBeenCalledWith('#c41e3a')
    expect(setB).toHaveBeenCalledWith('#c41e3a')
  })

  it('captures and restores original base colors', () => {
    const setA = vi.fn()
    const setB = vi.fn()
    const materials: ModelViewerMaterial[] = [
      { pbrMetallicRoughness: { setBaseColorFactor: setA, baseColorFactor: '#111111' } },
      { pbrMetallicRoughness: { setBaseColorFactor: setB, baseColorFactor: [1, 0.5, 0.25, 1] } },
    ]
    const originals = captureOriginalBaseColors(materials)
    expect(originals[0]).toBe('#111111')
    expect(originals[1]).toEqual([1, 0.5, 0.25, 1])

    applyMaterialColorToAll(materials, '#ffffff')
    restoreOriginalBaseColors(materials, originals)
    expect(setA).toHaveBeenLastCalledWith('#111111')
    expect(setB).toHaveBeenLastCalledWith([1, 0.5, 0.25, 1])
  })
})