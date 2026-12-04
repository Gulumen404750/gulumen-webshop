import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { t } from '@/i18n/translations'
import hu from '@/i18n/translations/hu.json'
import en from '@/i18n/translations/en.json'
import de from '@/i18n/translations/de.json'
import ro from '@/i18n/translations/ro.json'
import {
  DELIVERY_WINDOWS,
  deliveryKindForProduct,
  deliveryKindsForProducts,
} from '@/lib/delivery-times'
import { privacyNotice, PRIVACY_PLACEHOLDERS } from '@/lib/privacy-notice'

const MADE_HU = 'Rendelésre készülő termékek: szállítás várhatóan 5–10 munkanap.'

describe('delivery windows', () => {
  it('keeps one editable default per product type', () => {
    expect(DELIVERY_WINDOWS).toEqual({
      inStockDispatchHours: { min: 24, max: 48 },
      madeToOrderBusinessDays: { min: 5, max: 10 },
      sourcingBusinessDays: { min: 7, max: 14 },
    })
  })

  it('uses the made-to-order sentence for 3D products and the same sentence on every storefront key', () => {
    expect(deliveryKindForProduct({ type: 'stock', category: '3d-otthon' })).toBe('made_to_order')
    expect(deliveryKindForProduct({ type: 'stock', category: 'taskak' })).toBe('in_stock')
    expect(deliveryKindForProduct({ type: 'sourcing_deal', category: '3d-otthon' })).toBe('sourcing')
    expect(
      deliveryKindsForProducts([
        { category: '3d-konyha' },
        { type: 'sourcing_deal' },
        { category: 'taskak' },
      ])
    ).toEqual(['made_to_order', 'in_stock', 'sourcing'])

    for (const key of [
      'delivery.madeToOrder',
      'home.trustDispatch',
      'home.whyUs4Text',
      'home.faq3a',
      'cart.block3DDispatch',
    ]) {
      expect(t(hu, key), key).toBe(MADE_HU)
    }
    expect(t(hu, 'delivery.inStock')).toBe('Készleten lévő termékek: feladás 24–48 órán belül.')
    expect(t(hu, 'delivery.sourcing')).toBe(
      'Egyedi beszerzésű termékek: szállítás várhatóan 7–14 munkanap.'
    )
    expect(t(hu, 'pages.aszf.shippingText')).toContain(MADE_HU)
    expect(t(hu, 'pages.shipping.fullDescription', { shippingThreshold: '25 000 Ft' })).toContain(MADE_HU)
    expect(t(hu, 'faq.aShipping')).toContain(MADE_HU)
  })

  it('interpolates the same windows in en, de and ro', () => {
    for (const dict of [en, de, ro]) {
      const made = t(dict, 'delivery.madeToOrder')
      const stock = t(dict, 'delivery.inStock')
      const sourcing = t(dict, 'delivery.sourcing')
      expect(made).toContain('5')
      expect(made).toContain('10')
      expect(made).not.toContain('{')
      expect(stock).toContain('24')
      expect(stock).toContain('48')
      expect(sourcing).toContain('7')
      expect(sourcing).toContain('14')
      expect(t(dict, 'home.trustDispatch')).toBe(made)
      expect(t(dict, 'cart.block3DDispatch')).toBe(made)
      expect(t(dict, 'cart.blockStockDispatch')).toBe(stock)
      expect(t(dict, 'cart.blockSourcingDelivery')).toBe(sourcing)
    }
  })

  it('does not leave a second hardcoded delivery range in the storefront source', () => {
    const files = [
      'src/i18n/translations/hu.json',
      'src/i18n/translations/en.json',
      'src/i18n/translations/de.json',
      'src/i18n/translations/ro.json',
      'src/lib/order-email.ts',
      'src/lib/visitor-time.ts',
      'src/lib/gulumen-cx-handbook.ts',
      'src/app/api/ai-voice/route.ts',
      'src/app/(static-info)/aszf/page.tsx',
      'src/app/(static-info)/szallitas/page.tsx',
      'src/app/(static-info)/visszakuldes/page.tsx',
      'src/app/termek/[slug]/ProductPageContent.tsx',
      'src/components/ProductCard.tsx',
      'src/components/CartDrawer.tsx',
      'src/components/MobileCartStickyBanner.tsx',
      'src/app/fizetes/page.tsx',
      'src/app/kosar/page.tsx',
    ]
    for (const file of files) {
      const src = readFileSync(join(process.cwd(), file), 'utf8')
      expect(src, file).not.toMatch(/24–48|7–14|2–5 munkanap|2–5 business days|2–5 Werktage|2–5 zile/)
    }
    const product = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf8')
    expect(product).toContain('deliveryPhraseKeyForProduct(product)')
    const footer = readFileSync(join(process.cwd(), 'src/components/Footer.tsx'), 'utf8')
    expect(footer).toContain('href="/adatvedelem"')
    const consent = readFileSync(join(process.cwd(), 'src/components/RegistrationConsentFields.tsx'), 'utf8')
    expect(consent).toContain('href="/adatvedelem"')
    const checkout = readFileSync(join(process.cwd(), 'src/app/fizetes/page.tsx'), 'utf8')
    expect(checkout).toContain('href="/adatvedelem"')
    const config = readFileSync(join(process.cwd(), 'next.config.js'), 'utf8')
    expect(config).toContain("source: '/adatkezeles'")
    expect(config).toContain("destination: '/adatvedelem'")
  })
})

describe('privacy notice', () => {
  const facts = {
    controllerName: PRIVACY_PLACEHOLDERS.controllerName,
    address: PRIVACY_PLACEHOLDERS.address,
    taxId: PRIVACY_PLACEHOLDERS.taxId,
    email: 'postmaster@gulumen.com',
    phone: PRIVACY_PLACEHOLDERS.phone,
  }

  it('renders the Hungarian notice with controller, bases, processors, rights and NAIH', () => {
    const notice = privacyNotice('hu', facts)
    const text = [notice.title, notice.draft, ...notice.sections.flatMap((s) => [s.title, ...s.paragraphs])].join('\n')
    expect(notice.sections.map((s) => s.id)).toEqual([
      'controller',
      'categories',
      'purposes',
      'bases',
      'processors',
      'retention',
      'rights',
      'complaint',
    ])
    expect(text).toContain('[ADATKEZELŐ NEVE]')
    expect(text).toContain('[Cím]')
    expect(text).toContain('[ADÓSZÁM]')
    expect(text).toContain('postmaster@gulumen.com')
    expect(text).toContain('Stripe')
    expect(text).toContain('Resend')
    expect(text).toContain('Google')
    expect(text).toContain('Railway')
    expect(text).toContain('Bunny CDN')
    expect(text).toContain('Sentry')
    expect(text).toContain('NAIH')
    expect(text).toContain('jogi felülvizsgálat')
    for (const locale of ['en', 'de', 'ro'] as const) {
      expect(privacyNotice(locale, facts).sections).toHaveLength(notice.sections.length)
    }
  })

  it('is the page linked from the footer route', () => {
    const page = readFileSync(join(process.cwd(), 'src/app/(static-info)/adatvedelem/page.tsx'), 'utf8')
    expect(page).toContain('privacyNotice')
    expect(page).toContain('PRIVACY_PLACEHOLDERS')
    const redirect = readFileSync(join(process.cwd(), 'src/app/adatkezeles/page.tsx'), 'utf8')
    expect(redirect).toContain("redirect('/adatvedelem')")
  })
})
