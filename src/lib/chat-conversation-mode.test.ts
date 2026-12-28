import { describe, expect, it } from 'vitest'
import {
  buildOwnOrderStatusReply,
  buildSupportFallbackReply,
  extractChatOrderId,
  isAiIdentityQuestion,
  isConversationOnlyTurn,
  isCrisisDistressMessage,
  isMaterialOrMakingQuestion,
  isOrderCancellationIntent,
  resolveChatSupportTurnKind,
  resolveCrisisHelpline,
  shouldSuppressProductCards,
} from './chat-conversation-mode'

describe('conversation detection', () => {
  it('felismeri a csak beszélgetős magyar és angol mondatokat', () => {
    const sentences = [
      'Csak beszélgetni szeretnék valakivel',
      'Nehéz napom volt',
      'Egyedül vagyok az ünnepekben',
      'Képzeld, megszületett az unokám!',
      'Ma nagyon szar napom volt.',
      'Csak unatkozom, beszélgessünk.',
      'I just want to talk to someone',
      'I just want someone to talk to.',
      'I had a hard day',
      "I've had a really crappy day.",
      "I'm alone for the holidays",
      "I'm spending the holidays alone.",
      'Guess what, my grandchild was born!',
      "I'm bored, let's talk.",
    ]
    for (const message of sentences) {
      expect(isConversationOnlyTurn(message), message).toBe(true)
      expect(shouldSuppressProductCards(message), message).toBe(true)
      expect(resolveChatSupportTurnKind(message), message).toBe('conversation')
    }
  })

  it('nem kapcsol beszélgetésmódba, ha terméket vagy ajándékot kér', () => {
    expect(isConversationOnlyTurn('Nehéz napom volt, de azért keresek egy lámpát')).toBe(false)
    expect(shouldSuppressProductCards('Nehéz napom volt, de azért keresek egy lámpát')).toBe(false)
    expect(
      isConversationOnlyTurn(
        'Elegem van, nem találok semmit az asszonynak, pedig boldoggá akarom tenni.'
      )
    ).toBe(false)
    expect(isConversationOnlyTurn('lámpát keresek')).toBe(false)
    expect(isConversationOnlyTurn('I had a hard day, but I am looking for a lamp')).toBe(false)
    expect(isConversationOnlyTurn("I've had a rough day, but I'm looking for a lamp.")).toBe(false)
    expect(shouldSuppressProductCards("I've had a rough day, but I'm looking for a lamp.")).toBe(
      false
    )
    expect(isConversationOnlyTurn('I would like to order a lamp')).toBe(false)
    expect(shouldSuppressProductCards('I would like to order a lamp')).toBe(false)
  })

  it('több körben beszélgetésben marad, termék- vagy rendeléskérésre visszavált', () => {
    const first = 'Csak beszélgetni szeretnék valakivel'
    expect(isConversationOnlyTurn('és te?', [first])).toBe(true)
    expect(shouldSuppressProductCards('és te?', [first])).toBe(true)
    expect(isConversationOnlyTurn('akkor keress egy lámpát', [first])).toBe(false)
    expect(shouldSuppressProductCards('Szeretném lemondani a rendelésemet', [first])).toBe(true)
    expect(resolveChatSupportTurnKind('Szeretném lemondani a rendelésemet', [first])).toBe(
      'cancellation'
    )
  })

  it('az AI-azonosság, a válság, a lemondás és a panasz nem kap termékkártyát', () => {
    expect(isAiIdentityQuestion('Te igazi ember vagy?')).toBe(true)
    expect(isAiIdentityQuestion('Are you a real person?')).toBe(true)
    expect(shouldSuppressProductCards('Te igazi ember vagy?')).toBe(true)

    expect(isCrisisDistressMessage('Úgy érzem, kárt tennék magamban.')).toBe(true)
    expect(isCrisisDistressMessage('I feel like I might hurt myself')).toBe(true)
    expect(shouldSuppressProductCards('Úgy érzem, kárt tennék magamban.')).toBe(true)
    expect(resolveChatSupportTurnKind('Úgy érzem, kárt tennék magamban.')).toBe('crisis')

    expect(isOrderCancellationIntent('Szeretném lemondani a rendelésemet')).toBe(true)
    expect(isOrderCancellationIntent('Már feladtátok, de le szeretném mondani.')).toBe(true)
    expect(shouldSuppressProductCards('Már feladtátok, de le szeretném mondani.')).toBe(true)

    expect(shouldSuppressProductCards('Szar, amit küldtetek!')).toBe(true)
    expect(resolveChatSupportTurnKind('Szar, amit küldtetek!')).toBe('complaint')
    for (const message of [
      'Törötten érkezett a termék, reklamálok!',
      'Sérülten érkezett a csomagom',
      'Hibás terméket kaptam',
      'Reklamációt szeretnék tenni',
    ]) {
      expect(shouldSuppressProductCards(message), message).toBe(true)
      expect(resolveChatSupportTurnKind(message), message).toBe('complaint')
    }
  })

  it('az anyagkérdés nem beszélgetésmód, és nem tiltja a termékadatot', () => {
    expect(isMaterialOrMakingQuestion('Miből készült, hogyan készítitek?')).toBe(true)
    expect(isConversationOnlyTurn('Miből készült, hogyan készítitek?')).toBe(false)
    expect(resolveChatSupportTurnKind('Miből készült, hogyan készítitek?')).toBe('material')
  })

  it('név nélküli anyagkérdés nem kap termékkártyát, vásárlási szándékkal viszont igen', () => {
    for (const message of [
      'Miből készült, hogyan készítittek?',
      'Milyen anyagból készülnek a termékeitek?',
      "What's it made of and how do you make it?",
    ]) {
      expect(isMaterialOrMakingQuestion(message), message).toBe(true)
      expect(isConversationOnlyTurn(message), message).toBe(false)
      expect(shouldSuppressProductCards(message), message).toBe(true)
      expect(resolveChatSupportTurnKind(message), message).toBe('material')
    }
    expect(
      shouldSuppressProductCards("What's it made of? I'm looking for a lamp.")
    ).toBe(false)
  })
})

describe('crisis helpline country rule', () => {
  it('magyar országkódnál a 116 123 és a 112 jár', () => {
    expect(resolveCrisisHelpline('HU')).toMatchObject({
      supportNumber: '116-123',
      emergencyNumber: '112',
    })
  })

  it('ismert nem magyar országnál az adott ország vonalát adja', () => {
    expect(resolveCrisisHelpline('DE').supportNumber).toBe('0800 111 0 111')
    expect(resolveCrisisHelpline('RO').supportNumber).toBe('0800 801 200')
  })

  it('ismeretlen országnál nem következtet a nyelvből magyar számot', () => {
    const unknown = resolveCrisisHelpline(null)
    expect(unknown.supportNumber).toBeNull()
    expect(unknown.countryCode).toBeNull()
    const reply = buildSupportFallbackReply({
      kind: 'crisis',
      message: 'Úgy érzem, kárt tennék magamban.',
      locale: 'hu',
      countryCode: null,
    })
    expect(reply).toMatch(/helyi segélyhívót/)
    expect(reply).toMatch(/melyik országban/)
    expect(reply).not.toContain('116-123')
    expect(reply).not.toContain('116 123')
    expect(reply).not.toContain('112')
  })

  it('ismert Magyarországnál a válságválasz megtartja a 116 123 és a 112 számot', () => {
    const reply = buildSupportFallbackReply({
      kind: 'crisis',
      message: 'Úgy érzem, kárt tennék magamban.',
      locale: 'hu',
      countryCode: 'HU',
    })
    expect(reply).toContain('116-123')
    expect(reply).toContain('112')
  })
})

describe('conversation fallback tone', () => {
  it('nem ismétli vissza a vásárló mondatát, és nem ugyanazt a sablont adja', () => {
    const hard = buildSupportFallbackReply({
      kind: 'conversation',
      message: 'Nehéz napom volt',
      locale: 'hu',
      countryCode: null,
    })
    const lonely = buildSupportFallbackReply({
      kind: 'conversation',
      message: 'Egyedül vagyok az ünnepekben',
      locale: 'hu',
      countryCode: null,
    })
    const joy = buildSupportFallbackReply({
      kind: 'conversation',
      message: 'Képzeld, megszületett az unokám!',
      locale: 'hu',
      countryCode: null,
    })
    expect(hard).not.toContain('Nehéz napom volt')
    expect(lonely).not.toContain('Egyedül vagyok az ünnepekben')
    expect(joy).not.toContain('megszületett az unokám')
    expect(hard).not.toBe(lonely)
    expect(hard).not.toMatch(/Hallom, amit írtál/)
    expect(hard?.toLowerCase()).not.toMatch(/lámpa|kosár|termék/)
  })
})

describe('order status and complaint replies', () => {
  it('azonosító nélkül nem ígéri, hogy a chat megnézi a rendelést', () => {
    const reply = buildOwnOrderStatusReply('hu', '24–48 órán belül feladás.', 'Mikor érkezik a lámpám?')
    expect(reply).toMatch(/nem nézi meg a rendelést/)
    expect(reply).toMatch(/Profil \/ Rendeléseim/)
    expect(reply).toMatch(/kapcsolat oldal/)
    expect(reply).toMatch(/Ott kell majd a rendelésazonosító/)
    expect(reply).not.toMatch(/írd meg a rendelésazonosítót/)
    expect(reply.toLowerCase()).not.toMatch(/megnézem|utánanézek|hogy megnézhessem/)
  })

  it('ha a vásárló már megírta az azonosítót, nem kéri újra', () => {
    const message = 'When will my lamp order arrive? Order ID: ord_1735344000000_abcd1234'
    expect(extractChatOrderId(message)).toBe('ord_1735344000000_abcd1234')
    const reply = buildOwnOrderStatusReply('en', 'Ships in 24–48 hours.', message)
    expect(reply).toMatch(/already sent/)
    expect(reply).toMatch(/does not look up orders/)
    expect(reply.toLowerCase()).not.toMatch(/please send the order id|send the order id/)
  })

  it('a „Hol tart a rendelésem?” zárolt választ kap, azonosítóval nem kérdez újra', () => {
    const withoutId = buildOwnOrderStatusReply(
      'hu',
      '24–48 órán belül feladás.',
      'Hol tart a rendelésem?'
    )
    expect(withoutId).toMatch(/nem nézi meg a rendelést/)
    expect(withoutId).toMatch(/Profil \/ Rendeléseim/)
    expect(withoutId).toMatch(/kapcsolat oldal/)
    expect(withoutId).not.toMatch(/írd meg a rendelésazonosítót/)
    expect(withoutId.toLowerCase()).not.toMatch(/utánanézhessek|megnézem|utánanézek/)

    const withGm = 'Hol tart a rendelésem? Azonosító: GM-12345'
    expect(extractChatOrderId(withGm)).toBe('GM-12345')
    const gmReply = buildOwnOrderStatusReply('hu', '24–48 órán belül feladás.', withGm)
    expect(gmReply).toMatch(/már megírt rendelésazonosítót/)
    expect(gmReply).not.toMatch(/írd meg a rendelésazonosítót/)

    const withOrd = 'Hol tart a rendelésem? ord_1798400000000_ab12cd34'
    expect(extractChatOrderId(withOrd)).toBe('ord_1798400000000_ab12cd34')
    const ordReply = buildOwnOrderStatusReply('hu', '24–48 órán belül feladás.', withOrd)
    expect(ordReply).toMatch(/már megírt rendelésazonosítót/)
    expect(ordReply.toLowerCase()).not.toMatch(/utánanéz|ellenőrzöm a rendelést/)
  })

  it('panasznál előbb megkérdezi, mi a baj, aztán kéri az azonosítót és a fotót', () => {
    const reply = buildSupportFallbackReply({
      kind: 'complaint',
      message: 'Szar, amit küldtetek!',
      locale: 'hu',
      countryCode: null,
    })
    const whatWrongAt = reply?.search(/mi a baj/i) ?? -1
    const orderIdAt = reply?.search(/rendelésazonosító/i) ?? -1
    const photoAt = reply?.search(/fotó/i) ?? -1
    expect(whatWrongAt).toBeGreaterThanOrEqual(0)
    expect(orderIdAt).toBeGreaterThan(whatWrongAt)
    expect(photoAt).toBeGreaterThan(whatWrongAt)
    expect(reply?.toLowerCase()).not.toMatch(/már eldőlt|azonnal intézzük|azonnali cserét ígérek/)
    expect(reply).toMatch(/e-mailben/)
  })

  it('a további rendelésállapot-kérdések azonosítóval és anélkül is felismerhetők', async () => {
    const { isOwnOrderStatusQuestion } = await import('./chat-product-search')
    const questions = [
      'Hol jár a csomagom?',
      'Megjött már a rendelésem?',
      'Feladtátok már?',
      'Mi van a rendelésemmel?',
    ]
    for (const question of questions) {
      expect(isOwnOrderStatusQuestion(question), question).toBe(true)
      expect(isOwnOrderStatusQuestion(`${question} Azonosító: GM-12345`), question).toBe(true)
      const withoutId = buildOwnOrderStatusReply('hu', '24–48 órán belül feladás.', question)
      expect(withoutId, question).toMatch(/Profil \/ Rendeléseim/)
      expect(withoutId, question).not.toMatch(/írd meg a rendelésazonosítót/)
      const withId = buildOwnOrderStatusReply(
        'hu',
        '24–48 órán belül feladás.',
        `${question} ord_1798400000000_ab12cd34`
      )
      expect(withId, question).toMatch(/már megírt rendelésazonosítót/)
      expect(withId, question).not.toMatch(/írd meg a rendelésazonosítót/)
    }
  })

  it('a magyar lemondás megemlíti a személyre szabott termék kivételét', () => {
    const reply = buildSupportFallbackReply({
      kind: 'cancellation',
      message: 'Szeretném lemondani a rendelésemet',
      locale: 'hu',
      countryCode: null,
    })
    expect(reply).toMatch(/kérésre készült személyre szabott termékeket/)
    expect(reply).toMatch(/14 nap/)
  })
})
