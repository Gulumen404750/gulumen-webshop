/**
 * Filament előnézet színek a ProductModelViewer színfájához (model-viewer anyag színezés).
 */

export type ModelViewerPbr = {
  setBaseColorFactor: (v: string | number[]) => void
  baseColorFactor?: string | number[]
}

export type ModelViewerMaterial = {
  pbrMetallicRoughness?: ModelViewerPbr
}

export const MODEL_VIEWER_FILAMENT_SWATCHES = [
  { id: 'green', name: 'Zöld', hex: '#16a34a' },
  { id: 'brown', name: 'Barna', hex: '#8b4513' },
  { id: 'black', name: 'Fekete', hex: '#1a1a1a' },
  { id: 'white', name: 'Fehér', hex: '#ffffff' },
  { id: 'red', name: 'Piros', hex: '#c41e3a' },
  { id: 'blue', name: 'Kék', hex: '#2563eb' },
  { id: 'grey', name: 'Szürke', hex: '#6b7280' },
  { id: 'gold', name: 'Arany', hex: '#d4af37' },
  { id: 'orange', name: 'Narancs', hex: '#ea580c' },
] as const

export type ModelViewerFilamentSwatch = (typeof MODEL_VIEWER_FILAMENT_SWATCHES)[number]

export function findSwatchByHex(hex: string | undefined): ModelViewerFilamentSwatch | undefined {
  if (!hex) return undefined
  const normalized = hex.trim().toLowerCase()
  return MODEL_VIEWER_FILAMENT_SWATCHES.find((s) => s.hex.toLowerCase() === normalized)
}

export function captureOriginalBaseColors(materials: ModelViewerMaterial[] | undefined): (string | number[] | undefined)[] {
  if (!materials?.length) return []
  return materials.map((mat) => {
    const pbr = mat.pbrMetallicRoughness
    if (!pbr) return undefined
    const factor = pbr.baseColorFactor
    if (factor === undefined) return undefined
    return Array.isArray(factor) ? [...factor] : factor
  })
}

export function applyMaterialColorToAll(materials: ModelViewerMaterial[] | undefined, hex: string | undefined): boolean {
  if (!materials?.length || !hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false
  let applied = true
  for (const mat of materials) {
    const pbr = mat.pbrMetallicRoughness
    if (!pbr) { applied = false; continue }
    try {
      pbr.setBaseColorFactor(hex)
    } catch {
      applied = false
    }
  }
  return applied
}

export function restoreOriginalBaseColors(
  materials: ModelViewerMaterial[] | undefined,
  originals: (string | number[] | undefined)[]
): void {
  if (!materials?.length) return
  materials.forEach((mat, i) => {
    const original = originals[i]
    if (original === undefined) return
    const pbr = mat.pbrMetallicRoughness
    if (!pbr) return
    try {
      pbr.setBaseColorFactor(original)
    } catch {
      // ignore
    }
  })
}