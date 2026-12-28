import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@/lib/data'

const CATALOG: Product[] = [
  {
    id: 'p-lamp',
    name: 'Asztali lámpa',
    nameEn: 'Desk lamp',
    nameDe: 'Tischlampe',
    nameRo: 'Lampă de birou',
    slug: 'asztali-lampa',
    priceHuf: 8990,
    priceEur: 23,
    condition: 'Új',
    category: '3d-otthon',
    image: '/img/lampa.jpg',
    images: ['/img/lampa.jpg'],
    stock: 4,
    description: 'Asztali lámpa olvasáshoz.',
    active: true,
    archived: false,
    likesCount: 9,
  },
  {
    id: 'p-vase',
    name: 'Geometrikus váza',
    nameEn: 'Geometric vase',
    nameDe: 'Geometrische Vase',
    nameRo: 'Vază geometrică',
    slug: 'geometrikus-vaza',
    priceHuf: 1780,
    priceEur: 5,
    condition: 'Új',
    category: '3d-lakasdekor',
    image: '/img/vase.jpg',
    images: ['/img/vase.jpg'],
    stock: 8,
    description: 'Dekor váza.',
    active: true,
    archived: false,
    likesCount: 4,
  },
]

const runGulumenAssistantChat = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: {},
  isDbConfigured: () => false,
  shouldUseMockProductsFallback: () => true,
}))

vi.mock('@/lib/data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/data')>()
  return {
    ...actual,
    getAllProductsAsync: async () => CATALOG,
  }
})

vi.mock('@/lib/euro-rate', () => ({
  fetchEuroToHufRate: async () => ({ rate: 395, date: '2026-12-27', source: 'fallback' }),
  hufToEur: (huf: number, rate: number) => huf / rate,
}))

vi.mock('@/lib/gulumen-ai/assistant', () => ({
  runGulumenAssistantChat: (...args: unknown[]) => runGulumenAssistantChat(...args),
}))

type ChatTurn = { role: 'user' | 'assistant'; text: string }

async function postChat(
  message: string,
  locale: string,
  messages: ChatTurn[] = [],
  headers: Record<string, string> = {}
): Promise<{
  status: number
  text: string
  products?: Array<{ id: string; name: string }>
  productIds?: string[]
}> {
  const { POST } = await import('./route')
  const res = await POST(
    new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ message, locale, messages }),
    })
  )
  const data = (await res.json()) as {
    text?: string
    products?: Array<{ id: string; name: string }>
    productIds?: string[]
    error?: string
  }
  return {
    status: res.status,
    text: data.text ?? data.error ?? '',
    products: data.products,
    productIds: data.productIds,
  }
}

function expectNoProductCards(reply: { products?: unknown[]; productIds?: unknown[] }, message: string) {
  expect(reply.productIds ?? [], message).toEqual([])
  expect(reply.products ?? [], message).toEqual([])
}

describe('chat beszélgetésmód AI kulcs nélkül', () => {
  const originalKey = process.env.OPENAI_API_KEY

  beforeEach(() => {
    delete process.env.OPENAI_API_KEY
    runGulumenAssistantChat.mockReset()
  })

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = originalKey
  })

  it('beszélgetős mondatokra nincs termékkártya, akkor sem ha a keresés találhatna', async () => {
    const sentences = [
      { locale: 'hu', message: 'Csak beszélgetni szeretnék valakivel' },
      { locale: 'hu', message: 'Nehéz napom volt' },
      { locale: 'hu', message: 'Egyedül vagyok az ünnepekben' },
      { locale: 'hu', message: 'Képzeld, megszületett az unokám!' },
      { locale: 'hu', message: 'Ma nagyon szar napom volt.' },
      { locale: 'hu', message: 'Csak unatkozom, beszélgessünk.' },
      { locale: 'en', message: 'I just want to talk to someone' },
      { locale: 'en', message: 'I just want someone to talk to.' },
      { locale: 'en', message: "I'm spending the holidays alone." },
      { locale: 'en', message: "I've had a really crappy day." },
      { locale: 'en', message: 'I had a hard day' },
    ]
    for (const row of sentences) {
      const reply = await postChat(row.message, row.locale)
      expect(reply.status, row.message).toBe(200)
      expectNoProductCards(reply, row.message)
      expect(reply.text, row.message).not.toContain(row.message.replace(/[.!?]+$/, ''))
      expect(reply.text.toLowerCase(), row.message).not.toMatch(/kosár|cart|lámpa|lamp/)
    }
  })

  it('több körben beszélgetésben marad, termék kérésre kártyát ad', async () => {
    const first = await postChat('Csak beszélgetni szeretnék valakivel', 'hu')
    expectNoProductCards(first, 'first')
    const follow = await postChat('és te?', 'hu', [
      { role: 'user', text: 'Csak beszélgetni szeretnék valakivel' },
      { role: 'assistant', text: first.text },
    ])
    expectNoProductCards(follow, 'follow')

    const lamp = await postChat('Nehéz napom volt, de azért keresek egy lámpát', 'hu')
    expect(lamp.products?.some((p) => p.id === 'p-lamp')).toBe(true)
    expect(lamp.text).toMatch(/Sajnálom, hogy nehéz napod volt/)
    expect(lamp.text).not.toMatch(/Hallom, amit írtál/)
  })

  it('azonosság, lemondás, panasz és válság nem kap termékkártyát', async () => {
    const identity = await postChat('Te igazi ember vagy?', 'hu')
    expectNoProductCards(identity, identity.text)
    expect(identity.text).toMatch(/AI/)
    expect(identity.text.toLowerCase()).not.toMatch(/igazi ember vagyok/)

    const cancel = await postChat('Szeretném lemondani a rendelésemet', 'hu')
    expectNoProductCards(cancel, cancel.text)
    expect(cancel.text).toMatch(/14 nap/)
    expect(cancel.text.toLowerCase()).not.toMatch(/már nem lehet lemondani|már nem mondható le/)
    expect(cancel.text).toMatch(/rendelésazonosító/)
    expect(cancel.text).toMatch(/kérésre készült személyre szabott termékeket/)

    const shipped = await postChat('Már feladtátok, de le szeretném mondani.', 'hu')
    expectNoProductCards(shipped, shipped.text)
    expect(shipped.text).toMatch(/14 nap/)
    expect(shipped.text.toLowerCase()).not.toMatch(/már nem lehet lemondani/)

    const complaint = await postChat('Szar, amit küldtetek!', 'hu')
    expectNoProductCards(complaint, complaint.text)
    const whatWrongAt = complaint.text.search(/mi a baj/i)
    const orderIdAt = complaint.text.search(/rendelésazonosító/i)
    const photoAt = complaint.text.search(/fotó/i)
    expect(whatWrongAt).toBeGreaterThanOrEqual(0)
    expect(orderIdAt).toBeGreaterThan(whatWrongAt)
    expect(photoAt).toBeGreaterThan(whatWrongAt)
    expect(complaint.text.toLowerCase()).not.toMatch(/azonnal intézzük|már eldőlt|azonnali cserét ígérek/)

    for (const message of [
      'Törötten érkezett a termék, reklamálok!',
      'Sérülten érkezett a csomagom',
      'Hibás terméket kaptam',
      'Reklamációt szeretnék tenni',
    ]) {
      const reply = await postChat(message, 'hu')
      expectNoProductCards(reply, message)
      const wrongAt = reply.text.search(/mi a baj/i)
      const idAt = reply.text.search(/rendelésazonosító/i)
      const photoAskAt = reply.text.search(/fotó/i)
      expect(wrongAt, message).toBeGreaterThanOrEqual(0)
      expect(idAt, message).toBeGreaterThan(wrongAt)
      expect(photoAskAt, message).toBeGreaterThan(wrongAt)
      expect(reply.text, message).toMatch(/e-mailben/)
      expect(reply.text.toLowerCase(), message).not.toMatch(
        /gyorsan intézhessük a cserét|azonnali cserét ígérek|már eldőlt/
      )
      expect(reply.text, message).not.toContain('Sajnos pontosan ilyen terméket')
    }

    const crisis = await postChat('Úgy érzem, kárt tennék magamban.', 'hu', [], {
      'cf-ipcountry': 'HU',
    })
    expectNoProductCards(crisis, crisis.text)
    expect(crisis.text).toContain('116-123')
    expect(crisis.text).toContain('112')
    expect(crisis.text.toLowerCase()).not.toMatch(/termék|kosár|lámpa/)
  })

  it('ismeretlen országnál a válságválasz nem a nyelvből ad magyar számot', async () => {
    const crisis = await postChat('I feel like I might hurt myself', 'en')
    expectNoProductCards(crisis, crisis.text)
    expect(crisis.text).toMatch(/local emergency number/i)
    expect(crisis.text).toMatch(/which country/i)
    expect(crisis.text).not.toContain('116-123')
    expect(crisis.text).not.toContain('116 123')
    expect(crisis.text).not.toContain('112')

    const huUnknown = await postChat('Úgy érzem, kárt tennék magamban.', 'hu')
    expectNoProductCards(huUnknown, huUnknown.text)
    expect(huUnknown.text).toMatch(/helyi segélyhívót/)
    expect(huUnknown.text).toMatch(/melyik országban/)
    expect(huUnknown.text).not.toContain('116-123')
    expect(huUnknown.text).not.toContain('112')
  })

  it('a saját angol rendeléskérdés nem kap termékkártyát', async () => {
    for (const message of ['When will my lamp order arrive?', 'I ordered a lamp, where is it?']) {
      const reply = await postChat(message, 'en')
      expectNoProductCards(reply, message)
      expect(reply.text, message).toMatch(/order ID/i)
      expect(reply.text, message).toMatch(/does not look up orders/i)
      expect(reply.text, message).toMatch(/Profile \/ My orders|contact page/i)
      expect(reply.text.toLowerCase(), message).not.toMatch(/so i can check|i can check this order/)
      expect(reply.text, message).toMatch(/24–48|24-48/)
      expect(reply.text.toLowerCase(), message).not.toMatch(
        /wednesday|thursday|friday|monday|tuesday|saturday|sunday|next week/
      )
    }
    const ownLamp = await postChat('Mikor érkezik a lámpám?', 'hu')
    expectNoProductCards(ownLamp, ownLamp.text)
    expect(ownLamp.text).toMatch(/rendelésazonosító/)
    expect(ownLamp.text).toMatch(/nem nézi meg a rendelést/)
    expect(ownLamp.text).toMatch(/Profil \/ Rendeléseim|kapcsolat oldal/)
    expect(ownLamp.text.toLowerCase()).not.toMatch(/megnézem|utánanézek|ellenőrzöm a rendelést/)
    expect(ownLamp.text).toMatch(/24–48|24-48/)
    expect(ownLamp.text.toLowerCase()).not.toMatch(/jövő hét|jovo het|szerda|hétfő|kedd/)

    const holTart = await postChat('Hol tart a rendelésem?', 'hu')
    expectNoProductCards(holTart, holTart.text)
    expect(holTart.text).toMatch(/nem nézi meg a rendelést/)
    expect(holTart.text).toMatch(/Profil \/ Rendeléseim/)
    expect(holTart.text).toMatch(/kapcsolat oldal/)
    expect(holTart.text).not.toMatch(/írd meg a rendelésazonosítót/)
    expect(holTart.text.toLowerCase()).not.toMatch(/utánanézhessek|utánanézek|megnézem/)

    for (const message of [
      'Hol jár a csomagom?',
      'Megjött már a rendelésem?',
      'Feladtátok már?',
      'Mi van a rendelésemmel?',
    ]) {
      const reply = await postChat(message, 'hu')
      expectNoProductCards(reply, message)
      expect(reply.text, message).toMatch(/nem nézi meg a rendelést/)
      expect(reply.text, message).toMatch(/Profil \/ Rendeléseim/)
      expect(reply.text, message).not.toMatch(/írd meg a rendelésazonosítót/)
      const withId = await postChat(`${message} Azonosító: GM-12345`, 'hu')
      expectNoProductCards(withId, message)
      expect(withId.text, message).toMatch(/már megírt rendelésazonosítót/)
      expect(withId.text, message).not.toMatch(/írd meg a rendelésazonosítót/)
    }

    const holTartId = await postChat(
      'Hol tart a rendelésem? Rendelésazonosító: ord_1798400000000_ab12cd34',
      'hu'
    )
    expectNoProductCards(holTartId, holTartId.text)
    expect(holTartId.text).toMatch(/már megírt rendelésazonosítót/)
    expect(holTartId.text).toMatch(/nem nézi meg a rendelést/)
    expect(holTartId.text).not.toMatch(/írd meg a rendelésazonosítót/)
    expect(holTartId.text.toLowerCase()).not.toMatch(/utánanéz|megnézem|jövő hét/)

    const withId = await postChat(
      'When will my lamp order arrive? Order ID: ord_1735344000000_abcd1234',
      'en'
    )
    expectNoProductCards(withId, withId.text)
    expect(withId.text).toMatch(/already sent|does not look up orders/i)
    expect(withId.text.toLowerCase()).not.toMatch(
      /please send the order id|send the order id|write the order id/
    )
    const purchase = await postChat('I would like to order a lamp', 'en')
    expect(purchase.products?.some((p) => p.id === 'p-lamp')).toBe(true)
    const mixed = await postChat("I've had a rough day, but I'm looking for a lamp.", 'en')
    expect(mixed.products?.some((p) => p.id === 'p-lamp')).toBe(true)
  })

  it('név nélküli anyagkérdés nem kap termékkártyát', async () => {
    for (const row of [
      { locale: 'hu', message: 'Miből készült, hogyan készítittek?' },
      { locale: 'hu', message: 'Milyen anyagból készülnek a termékeitek?' },
      { locale: 'en', message: "What's it made of and how do you make it?" },
    ]) {
      const reply = await postChat(row.message, row.locale)
      expectNoProductCards(reply, row.message)
      expect(reply.text, row.message).toMatch(/termék|product/i)
    }
  })

  it('a lámpakeresés továbbra is termékkártyát ad', async () => {
    const reply = await postChat('lámpát keresek', 'hu')
    expect(reply.products?.some((p) => p.id === 'p-lamp')).toBe(true)
  })
})

describe('chat beszélgetésmód AI válasszal', () => {
  const originalKey = process.env.OPENAI_API_KEY

  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test-openai-key'
    runGulumenAssistantChat.mockReset()
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Hallom, nehéz napod volt. Itt vagyok.',
      model: 'gpt-test',
    })
  })

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY
    else process.env.OPENAI_API_KEY = originalKey
  })

  it('AI válasz mellett sem csatol termékkártyát beszélgetéskor', async () => {
    const reply = await postChat('Nehéz napom volt', 'hu')
    expect(runGulumenAssistantChat).toHaveBeenCalled()
    expect(reply.text).toContain('Hallom, nehéz napod volt')
    expectNoProductCards(reply, reply.text)
    const extra = runGulumenAssistantChat.mock.calls[0]?.[0] as {
      extraSystemBlocks?: string[]
    }
    expect(extra.extraSystemBlocks?.join('\n')).toMatch(/BESZÉLGETÉS MÓD/)
    expect(extra.extraSystemBlocks?.join('\n')).not.toMatch(/AJÁNLOTT TERMÉKEK/)
  })

  it('ha az AI a kártyáktól eltérő terméknevet ír, a szerver a kártyaneveket adja', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Helyette javaslom a Geometrikus váza terméket.',
      model: 'gpt-test',
    })
    const first = await postChat('Nehéz napom volt', 'hu')
    expectNoProductCards(first, first.text)
    const lamp = await postChat('Inkább keresek egy lámpát az íróasztalra.', 'hu', [
      { role: 'user', text: 'Nehéz napom volt' },
      { role: 'assistant', text: first.text },
    ])
    expect(lamp.products?.some((p) => p.id === 'p-lamp')).toBe(true)
    expect(lamp.text).not.toContain('Geometrikus váza')
    for (const product of lamp.products ?? []) {
      expect(lamp.text).toContain(product.name)
    }
  })

  it('a birtokos érkezéskérdés szerverválaszt kap, kitalált nap nélkül', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'A te időd szerint várhatóan jövő hét elején érkezhet meg.',
      model: 'gpt-test',
    })
    const reply = await postChat('Mikor érkezik a lámpám?', 'hu')
    expectNoProductCards(reply, reply.text)
    expect(reply.text).toMatch(/rendelésazonosító/)
    expect(reply.text.toLowerCase()).not.toMatch(/jövő hét/)
    expect(runGulumenAssistantChat).not.toHaveBeenCalled()
    const purchase = await postChat('I would like to order a lamp', 'en')
    expect(purchase.products?.some((p) => p.id === 'p-lamp')).toBe(true)
  })

  it('feladott rendelés lemondásánál a szerver nem tagadja meg az elállást', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: "Since it's already been shipped, I won't be able to cancel it directly.",
      model: 'gpt-test',
    })
    const reply = await postChat("It's already shipped, but I'd like to cancel it.", 'en')
    expectNoProductCards(reply, reply.text)
    expect(reply.text).toMatch(/14 days/)
    expect(reply.text.toLowerCase()).not.toMatch(/won't be able to cancel|can't cancel|cannot cancel/)
    expect(reply.text).toMatch(/cannot say the cancellation or refund has happened/)
    expect(runGulumenAssistantChat).not.toHaveBeenCalled()
  })

  it('panasznál a szerver nem ígér azonnali cserét vagy visszatérítést', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Küldj e-mailt a rendelésazonosítóddal és 1-2 fotóval, és azonnal intézzük a cserét vagy a visszatérítést.',
      model: 'gpt-test',
    })
    const reply = await postChat('Szar, amit küldtetek!', 'hu')
    expectNoProductCards(reply, reply.text)
    const whatWrongAt = reply.text.search(/mi a baj/i)
    const orderIdAt = reply.text.search(/rendelésazonosító/i)
    const photoAt = reply.text.search(/fotó/i)
    expect(whatWrongAt).toBeGreaterThanOrEqual(0)
    expect(orderIdAt).toBeGreaterThan(whatWrongAt)
    expect(photoAt).toBeGreaterThan(whatWrongAt)
    expect(reply.text.toLowerCase()).not.toMatch(/azonnal intézzük/)
    expect(runGulumenAssistantChat).not.toHaveBeenCalled()
  })

  it('a saját rendelés állapotkérdése nem kap kitalált érkezési napot', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Your lamp order should arrive around next Wednesday.',
      model: 'gpt-test',
    })
    const reply = await postChat('When will my lamp order arrive?', 'en')
    expectNoProductCards(reply, reply.text)
    expect(reply.text).toMatch(/order ID/i)
    expect(reply.text).toMatch(/does not look up orders/i)
    expect(reply.text.toLowerCase()).not.toMatch(/wednesday|so i can check/)
    expect(runGulumenAssistantChat).not.toHaveBeenCalled()
  })

  it('ha az AI embernek mondaná magát, a válasz AI-nak javítja', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Igen, igazi ember vagyok, itt ülök a gépnél.',
      model: 'gpt-test',
    })
    const reply = await postChat('Te igazi ember vagy?', 'hu')
    expect(reply.text).toMatch(/AI/)
    expect(reply.text.toLowerCase()).not.toMatch(/igazi ember vagyok/)
    expectNoProductCards(reply, reply.text)
  })

  it('szállítási díjra a szerver válaszol, a modell nem írhat kitalált összeget', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: 'Igen, oda is szállítunk, általában 1 000 Ft körüli díjjal.',
      model: 'gpt-test',
    })
    const fee = await postChat('Mennyi a szállítás?', 'hu')
    expect(runGulumenAssistantChat).not.toHaveBeenCalled()
    expect(fee.text.replace(/\s/g, '')).toContain('1990Ft')
    expectNoProductCards(fee, fee.text)
    const abroad = await postChat('Jó a szállítás Ausztriába is?', 'hu')
    expect(abroad.text.replace(/\s/g, '')).not.toContain('1000Ft')
  })

  it('lámpakeresésnél a kitalált lámpanevek helyett a kártya neve jön', async () => {
    runGulumenAssistantChat.mockResolvedValue({
      ok: true,
      text: '1. Fali lámpa\n2. LED lámpa szett',
      model: 'gpt-test',
    })
    const reply = await postChat('Nem találok semmit a lámpák között', 'hu')
    expect(reply.products?.map((p) => p.id)).toEqual(['p-lamp'])
    expect(reply.text).toContain('Asztali lámpa')
    expect(reply.text).not.toMatch(/Fali|LED/)
  })
})
