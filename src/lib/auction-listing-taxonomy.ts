/** Aukciós hirdetés attribútum-listák (Vinted-szerű választókhoz). */

export type SizeProfile = 'clothing' | 'shoes' | 'pants' | 'kids' | 'none'

export const CLOTHING_SIZES = [
  'XXS',
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '3XL',
  '4XL',
  '_one_size',
  '_custom',
] as const

export const SHOE_SIZES_EU = Array.from({ length: 37 }, (_, i) => String(16 + i)) // 16–52
export const KIDS_CLOTHING_SIZES = [
  '50',
  '56',
  '62',
  '68',
  '74',
  '80',
  '86',
  '92',
  '98',
  '104',
  '110',
  '116',
  '122',
  '128',
  '134',
  '140',
  '146',
  '152',
  '158',
  '164',
  '_custom',
]
export const PANTS_SIZES = ['W24', 'W25', 'W26', 'W27', 'W28', 'W29', 'W30', 'W31', 'W32', 'W33', 'W34', 'W36', 'W38', '_custom']

export function sizesForProfile(profile: SizeProfile | string | null | undefined): string[] {
  if (profile === 'shoes') return [...SHOE_SIZES_EU, '_custom']
  if (profile === 'pants') return [...PANTS_SIZES]
  if (profile === 'kids') return [...KIDS_CLOTHING_SIZES]
  if (profile === 'none') return ['_one_size', '_custom']
  return [...CLOTHING_SIZES]
}

export type ColorOption = { id: string; hex: string; labelHu: string; labelEn: string; labelDe: string; labelRo: string }

export const AUCTION_COLORS: ColorOption[] = [
  { id: 'black', hex: '#111111', labelHu: 'Fekete', labelEn: 'Black', labelDe: 'Schwarz', labelRo: 'Negru' },
  { id: 'white', hex: '#f8fafc', labelHu: 'Fehér', labelEn: 'White', labelDe: 'Weiß', labelRo: 'Alb' },
  { id: 'grey', hex: '#9ca3af', labelHu: 'Szürke', labelEn: 'Grey', labelDe: 'Grau', labelRo: 'Gri' },
  { id: 'dark_grey', hex: '#4b5563', labelHu: 'Sötétszürke', labelEn: 'Dark grey', labelDe: 'Dunkelgrau', labelRo: 'Gri închis' },
  { id: 'brown', hex: '#78350f', labelHu: 'Barna', labelEn: 'Brown', labelDe: 'Braun', labelRo: 'Maro' },
  { id: 'beige', hex: '#d4c4a8', labelHu: 'Bézs', labelEn: 'Beige', labelDe: 'Beige', labelRo: 'Bej' },
  { id: 'cream', hex: '#fef3c7', labelHu: 'Krém', labelEn: 'Cream', labelDe: 'Creme', labelRo: 'Crem' },
  { id: 'red', hex: '#dc2626', labelHu: 'Piros', labelEn: 'Red', labelDe: 'Rot', labelRo: 'Roșu' },
  { id: 'burgundy', hex: '#7f1d1d', labelHu: 'Bordó', labelEn: 'Burgundy', labelDe: 'Bordeaux', labelRo: 'Bordo' },
  { id: 'blue', hex: '#2563eb', labelHu: 'Kék', labelEn: 'Blue', labelDe: 'Blau', labelRo: 'Albastru' },
  { id: 'navy', hex: '#1e3a8a', labelHu: 'Sötétkék', labelEn: 'Navy', labelDe: 'Marineblau', labelRo: 'Bleumarin' },
  { id: 'light_blue', hex: '#38bdf8', labelHu: 'Világoskék', labelEn: 'Light blue', labelDe: 'Hellblau', labelRo: 'Albastru deschis' },
  { id: 'green', hex: '#16a34a', labelHu: 'Zöld', labelEn: 'Green', labelDe: 'Grün', labelRo: 'Verde' },
  { id: 'yellow', hex: '#eab308', labelHu: 'Sárga', labelEn: 'Yellow', labelDe: 'Gelb', labelRo: 'Galben' },
  { id: 'orange', hex: '#ea580c', labelHu: 'Narancssárga', labelEn: 'Orange', labelDe: 'Orange', labelRo: 'Portocaliu' },
  { id: 'pink', hex: '#ec4899', labelHu: 'Rózsaszín', labelEn: 'Pink', labelDe: 'Rosa', labelRo: 'Roz' },
  { id: 'purple', hex: '#7c3aed', labelHu: 'Lila', labelEn: 'Purple', labelDe: 'Lila', labelRo: 'Mov' },
  { id: 'gold', hex: '#ca8a04', labelHu: 'Arany', labelEn: 'Gold', labelDe: 'Gold', labelRo: 'Auriu' },
  { id: 'silver', hex: '#94a3b8', labelHu: 'Ezüst', labelEn: 'Silver', labelDe: 'Silber', labelRo: 'Argintiu' },
  {
    id: 'multicolor',
    hex: 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)',
    labelHu: 'Többszínű',
    labelEn: 'Multicolor',
    labelDe: 'Mehrfarbig',
    labelRo: 'Multicolor',
  },
]

export const AUCTION_MATERIALS = [
  'Pamut',
  'Poliészter',
  'Nylon',
  'Gyapjú',
  'Len',
  'Selyem',
  'Viszkóz',
  'Elasztán',
  'Valódi bőr',
  'PU műbőr',
  'Műbőr / PU',
  'Velúr',
  'Gumi',
  'Műanyag',
  'Fa',
  'Fém',
  'Üveg',
  'Kerámia',
  'Farmer',
  'Egyéb',
  'Nem ismert',
] as const

export type ConditionOption = {
  id: string
  labelHu: string
  labelEn: string
  hintHu: string
  hintEn: string
}

export const AUCTION_CONDITIONS: ConditionOption[] = [
  {
    id: 'new_with_tags',
    labelHu: 'Új, címkével',
    labelEn: 'New with tags',
    hintHu: 'Soha nem használt, eredeti árcímke a terméken.',
    hintEn: 'Unused, original hangtag still attached.',
  },
  {
    id: 'new_without_tags',
    labelHu: 'Új, címke nélkül',
    labelEn: 'New without tags',
    hintHu: 'Új, de a címke hiányzik vagy levették.',
    hintEn: 'New item but tag removed or missing.',
  },
  {
    id: 'very_good',
    labelHu: 'Nagyon jó',
    labelEn: 'Very good',
    hintHu: 'Alig használt, minimális kopás.',
    hintEn: 'Barely worn, minimal signs of use.',
  },
  {
    id: 'good',
    labelHu: 'Jó',
    labelEn: 'Good',
    hintHu: 'Normál használat nyomai.',
    hintEn: 'Normal signs of wear.',
  },
  {
    id: 'satisfactory',
    labelHu: 'Megfelelő',
    labelEn: 'Satisfactory',
    hintHu: 'Látható kopás, de használható.',
    hintEn: 'Visible wear but fully usable.',
  },
  {
    id: 'damaged',
    labelHu: 'Hibás vagy sérült',
    labelEn: 'Faulty or damaged',
    hintHu: 'Hiány, szakadás vagy működési hiba – írd le külön.',
    hintEn: 'Defects or damage — describe separately.',
  },
]

export function colorLabel(colorId: string, locale: string): string {
  const c = AUCTION_COLORS.find((x) => x.id === colorId)
  if (!c) return colorId
  if (locale === 'de') return c.labelDe
  if (locale === 'ro') return c.labelRo
  if (locale === 'en') return c.labelEn
  return c.labelHu
}

export function conditionById(id: string): ConditionOption | undefined {
  return AUCTION_CONDITIONS.find((c) => c.id === id)
}

export function conditionLabel(id: string, locale: string): string {
  const c = conditionById(id)
  if (!c) return id
  return locale === 'en' ? c.labelEn : c.labelHu
}

export function sizeDisplay(size: string, locale: string): string {
  if (size === '_one_size') return locale === 'en' ? 'One size' : 'Egy méret'
  if (size === '_custom') return locale === 'en' ? 'Custom' : 'Egyedi méret'
  return size
}

/** Map Hungarian / English color words to color ids. */
export function matchColorIdsFromText(words: string[]): string[] {
  const lower = words.map((w) => w.toLowerCase())
  const ids: string[] = []
  for (const c of AUCTION_COLORS) {
    if (
      lower.some(
        (w) =>
          w.includes(c.labelHu.toLowerCase()) ||
          w.includes(c.labelEn.toLowerCase()) ||
          c.id === w
      )
    ) {
      ids.push(c.id)
    }
  }
  return [...new Set(ids)]
}

export function matchMaterialsFromText(words: string[]): string[] {
  const out: string[] = []
  const blob = words.join(' ').toLowerCase()
  for (const m of AUCTION_MATERIALS) {
    if (blob.includes(m.toLowerCase())) out.push(m)
  }
  if (blob.includes('pu') || blob.includes('műbőr') || blob.includes('faux leather')) {
    if (!out.includes('PU műbőr')) out.push('PU műbőr')
  }
  return [...new Set(out)]
}