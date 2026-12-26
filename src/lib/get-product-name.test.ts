import { describe, expect, it } from 'vitest'
import { getProductName, type Product } from '@/lib/data'

function product(partial: Partial<Product>): Product {
  return {
    id: 'p1',
    name: 'Asztalra akasztható kulcskampó-készlet',
    nameEn: 'Asztalra akasztható kulcskampó-készlet',
    slug: 'asztalra-akaszthato-kulcskampo-keszlet',
    priceHuf: 710,
    priceEur: 2,
    condition: 'Új',
    category: '3d-otthon',
    image: '',
    images: [],
    description: 'Leírás',
    stock: 10,
    ...partial,
  }
}

describe('getProductName', () => {
  it('uses the translated name when the locale field is filled', () => {
    const p = product({
      nameEn: 'Desk-mounted key hook set',
      nameDe: 'Schlüsselhaken-Set für den Tisch',
      nameRo: 'Set cârlige pentru chei de birou',
    })
    expect(getProductName(p, 'hu')).toBe('Asztalra akasztható kulcskampó-készlet')
    expect(getProductName(p, 'en')).toBe('Desk-mounted key hook set')
    expect(getProductName(p, 'de')).toBe('Schlüsselhaken-Set für den Tisch')
    expect(getProductName(p, 'ro')).toBe('Set cârlige pentru chei de birou')
  })

  it('falls back to the Hungarian name when a translation is blank', () => {
    const p = product({ nameEn: '  ', nameDe: '', nameRo: undefined })
    expect(getProductName(p, 'en')).toBe('Asztalra akasztható kulcskampó-készlet')
    expect(getProductName(p, 'de')).toBe('Asztalra akasztható kulcskampó-készlet')
    expect(getProductName(p, 'ro')).toBe('Asztalra akasztható kulcskampó-készlet')
  })
})
