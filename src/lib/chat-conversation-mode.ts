/**
 * Empatikus beszélgetésmód a webshop chathez.
 * A vásárló csak beszélgetni akar: nincs termékajánlás és nincs termékkártya,
 * amíg ő maga nem kér terméket vagy rendelést.
 */

import type { Locale } from '@/i18n/locales'
import {
  isFrustratedWithoutProduct,
  isOnlyNothingFound,
  reportsDamagedDelivery,
} from '@/lib/chat-message-intent'

export type ChatSupportTurnKind =
  | 'crisis'
  | 'identity'
  | 'cancellation'
  | 'complaint'
  | 'frustration'
  | 'conversation'
  | 'material'
  | 'shop'

export type CrisisHelpline = {
  countryCode: string | null
  supportLabel: string | null
  supportNumber: string | null
  emergencyNumber: string
}

const CRISIS_PATTERNS: RegExp[] = [
  /\b(kárt tennék magamban|kart tennek magamban|kárt teszek magamban|bántanám magam|bantanam magam|öngyilkos|ongyilkos|meg akarok halni|nem akarok élni|nem akarok elni|véget vetnék|veget vetnek|felvágom|felvagom)\b/i,
  /\b(elegem van az eletem?bol|elegem van az életem?ből|fed up with (my )?life)(?!\w)/i,
  /\b(kill myself|hurt myself|harm myself|end my life|suicide|suicidal|want to die|don't want to live|do not want to live)\b/i,
  /\b(mich umbringen|mir etwas antun|selbstmord|nicht mehr leben)\b/i,
  /\b(sa ma omor|sa-mi fac rau|sinucid|nu mai vreau sa traiesc)\b/i,
  /\b(immediate danger|közvetlen veszély|kozvetlen veszely|életveszély|eletveszely)\b/i,
]

const IDENTITY_PATTERNS: RegExp[] = [
  /\b(igazi ember vagy|valódi ember vagy|valodi ember vagy|ember vagy\??|ai vagy|robot vagy|gép vagy|gep vagy)\b/i,
  /\b(are you (a )?(real )?(person|human)|are you (an )?ai|are you a bot|are you a robot)\b/i,
  /\b(bist du (ein )?(echter )?mensch|bist du (eine )?ki|bist du ein bot)\b/i,
  /\b(esti (o )?persoana reala|esti om|esti un robot|esti ai)\b/i,
]

const CANCELLATION_PATTERNS: RegExp[] = [
  /\b(lemond\w*|lemondani|visszamond\w*|le\s+szeretn\w*\s+mondani|mondjam le|mondani a rendel)\b/i,
  /\b(cancel(lation)?|withdraw)\b/i,
  /\b(stornieren|widerruf)\b/i,
  /\b(anulez|anulare|retrage)\b/i,
]

const COMPLAINT_PATTERNS: RegExp[] = [
  /\b(amit küldtetek|amit kuldtetek|amit kaptam|szar amit|rossz amit|tönkrement|tonkrement)\b/i,
  /\b(reklamál\w*|reklamal\w*|reklamáció\w*|reklamacio\w*|panasz(?!kod)\w*)\b/i,
  /\b(what you sent|what you shipped|terrible (product|order|package)|awful (product|order))\b/i,
  /\b(was ihr geschickt|was ich bekommen|beschwerde)\b/i,
  /\b(ce ati trimis|ce am primit)\b/i,
]

const MATERIAL_PATTERNS: RegExp[] = [
  /\b(miből készült|mibol keszult|hogyan készítitek|hogyan keszititek|miből van|mibol van|milyen anyag\w*|anyagból|anyagbol)\b/i,
  /\b(what('?s| is) it made (of|from)|how do you make|what material)\b/i,
  /\b(woraus (ist|besteht)|wie stellt ihr|welches material)\b/i,
  /\b(din ce e facut|cum il faceti|ce material)\b/i,
]

const PRODUCT_OR_ORDER_SWITCH_PATTERNS: RegExp[] = [
  /\b(keresek|keresnék|keresnek|lámpa|lámpát|lampa|lamp|ajándék|ajandek|gift|termék|termek|product|kosár|kosar|cart)\b/i,
  /\b(rendelés|rendeles|rendelésem|rendelesem|order|csomag|szállítás|szallitas|shipping|fizet)\b/i,
  /\b(mit vegyek|mit adjak|ajánlj|ajanlj|recommend|looking for)\b/i,
]

const CONVERSATION_PATTERNS: RegExp[] = [
  /\b(csak beszélgetni|csak beszelgetni|beszélgetni szeretnék|beszelgetni szeretnek|beszélgessünk|beszelgessunk|valakivel beszél|valakivel beszel)\b/i,
  /\b(just want to talk|want to talk to someone|want someone to talk to|someone to talk to|let'?s (just )?talk|can we talk|chat with me)\b/i,
  /\b(nur reden|mit jemandem reden|lass uns reden)\b/i,
  /\b(doar sa vorbesc|vreau sa vorbesc|hai sa vorbim)\b/i,
  /\b(nehéz nap|nehez nap|rossz nap|szar nap|fárasztó nap|faraszto nap|napom volt)\b/i,
  /\b(hard day|bad day|rough day|awful day|terrible day|shit day|shitty day|crappy day)\b/i,
  /\b(schwerer tag|schlechter tag)\b/i,
  /\b(zi grea|zi proasta)\b/i,
  /\b(egyedül vagyok|egyedul vagyok|magányos|maganyos|magány|magany)\b/i,
  /\b(i('?m| am) (so )?lonely|i('?m| am) alone|alone (at|for|during) the holidays|spending the holidays alone|holidays alone)\b/i,
  /\b(ich bin allein|einsam)\b/i,
  /\b(sunt singur|sunt singura)\b/i,
  /\b(unatkozom|csak unatkozom)\b/i,
  /\b(i('?m| am) bored|just bored)\b/i,
  /\b(mir ist langweilig)\b/i,
  /\b(ma plictisesc)\b/i,
  /\b(képzeld|kepzeld|megszületett|megszuletett|unokám|unokam)\b/i,
  /\b(guess what|my grandchild|was born)\b/i,
  /\b(stell dir vor|enkelkind)\b/i,
  /\b(imagineaza-ti|nepotul)\b/i,
  /\b(örülök|orulok|boldog vagyok|szomorú vagyok|szomoru vagyok)\b/i,
]

const CONTINUATION_PATTERNS: RegExp[] = [
  /^(és te|es te|és nálad|es nalad|mesélj|meselj|folytasd|aha|értem|ertem|igen|nem|oké|oke|köszi|koszi)[\s!?.]*$/i,
  /^(and you|go on|tell me more|yeah|yes|no|ok|thanks)[\s!?.]*$/i,
]

const COUNTRY_HELPLINES: Record<string, { label: string; number: string; emergency: string }> = {
  HU: { label: 'Lelki Elsősegély', number: '116-123', emergency: '112' },
  DE: { label: 'Telefonseelsorge', number: '0800 111 0 111', emergency: '112' },
  AT: { label: 'Telefonseelsorge', number: '142', emergency: '112' },
  RO: { label: 'Alianța Română de Prevenție a Suicidului', number: '0800 801 200', emergency: '112' },
  GB: { label: 'Samaritans', number: '116-123', emergency: '999' },
  UK: { label: 'Samaritans', number: '116-123', emergency: '999' },
  IE: { label: 'Samaritans', number: '116-123', emergency: '112' },
  US: { label: '988 Suicide & Crisis Lifeline', number: '988', emergency: '911' },
  CH: { label: 'Die Dargebotene Hand', number: '143', emergency: '112' },
  SK: { label: 'Linka dôvery Nezábudka', number: '0800 800 566', emergency: '112' },
  PL: { label: 'Telefon wsparcia emocjonalnego', number: '116-123', emergency: '112' },
  CZ: { label: 'Linka první psychické pomoci', number: '116-123', emergency: '112' },
  NL: { label: '113 Zelfmoordpreventie', number: '0800 0113', emergency: '112' },
  BE: { label: 'Zelfmoordlijn 1813', number: '1813', emergency: '112' },
  FR: { label: '3114', number: '3114', emergency: '112' },
  IT: { label: 'Telefono Amico', number: '02 2327 2327', emergency: '112' },
  ES: { label: '024', number: '024', emergency: '112' },
}

function matchesAny(message: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(message))
}

function ascii(message: string): string {
  return message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function isCrisisDistressMessage(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  return matchesAny(msg, CRISIS_PATTERNS) || matchesAny(ascii(msg), CRISIS_PATTERNS)
}

export function isAiIdentityQuestion(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  return matchesAny(msg, IDENTITY_PATTERNS) || matchesAny(ascii(msg), IDENTITY_PATTERNS)
}

export function isOrderCancellationIntent(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  return matchesAny(msg, CANCELLATION_PATTERNS) || matchesAny(ascii(msg), CANCELLATION_PATTERNS)
}

export function isShopComplaintMessage(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  return (
    matchesAny(msg, COMPLAINT_PATTERNS) ||
    matchesAny(ascii(msg), COMPLAINT_PATTERNS) ||
    reportsDamagedDelivery(msg)
  )
}

export function isMaterialOrMakingQuestion(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  return matchesAny(msg, MATERIAL_PATTERNS) || matchesAny(ascii(msg), MATERIAL_PATTERNS)
}

export function hasProductOrOrderSwitchIntent(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  if (isOrderCancellationIntent(msg) || isShopComplaintMessage(msg)) return true
  return (
    matchesAny(msg, PRODUCT_OR_ORDER_SWITCH_PATTERNS) ||
    matchesAny(ascii(msg), PRODUCT_OR_ORDER_SWITCH_PATTERNS)
  )
}

export function hasConversationSignal(message: string): boolean {
  const msg = message.trim()
  if (!msg) return false
  return matchesAny(msg, CONVERSATION_PATTERNS) || matchesAny(ascii(msg), CONVERSATION_PATTERNS)
}

function isJoyConversation(message: string): boolean {
  const asciiMsg = ascii(message)
  return /(megszuletett|unokam|guess what|was born|grandchild|enkelkind|nepotul|orulok|boldog vagyok)/.test(
    asciiMsg
  )
}

function isConversationContinuation(message: string): boolean {
  return matchesAny(message.trim(), CONTINUATION_PATTERNS)
}

/**
 * Csak beszélgetés: a mostani üzenet (vagy a folytatás) nem kér terméket/rendelést.
 * Vegyes mondat („nehéz napom volt, de keresek egy lámpát”) nem beszélgetésmód.
 */
export function isConversationOnlyTurn(
  message: string,
  priorUserMessages: string[] = []
): boolean {
  const msg = message.trim()
  if (!msg) return false
  if (isCrisisDistressMessage(msg) || isAiIdentityQuestion(msg)) return false
  if (isOrderCancellationIntent(msg) || isShopComplaintMessage(msg)) return false
  if (isMaterialOrMakingQuestion(msg)) return false
  if (hasProductOrOrderSwitchIntent(msg)) return false
  if (hasConversationSignal(msg)) return true

  const prior = priorUserMessages.map((row) => row.trim()).filter(Boolean)
  if (prior.length === 0) return false
  const lastPrior = prior[prior.length - 1]
  if (!isConversationOnlyTurn(lastPrior, prior.slice(0, -1))) return false
  return isConversationContinuation(msg) || (!hasProductOrOrderSwitchIntent(msg) && msg.length <= 80)
}

export function shouldSuppressProductCards(
  message: string,
  priorUserMessages: string[] = []
): boolean {
  if (isCrisisDistressMessage(message)) return true
  if (isAiIdentityQuestion(message)) return true
  if (isOrderCancellationIntent(message)) return true
  if (isShopComplaintMessage(message)) return true
  if (isConversationOnlyTurn(message, priorUserMessages)) return true
  if (isFrustratedWithoutProduct(message)) return true
  if (isMaterialOrMakingQuestion(message) && !hasProductOrOrderSwitchIntent(message)) return true
  return false
}

export function resolveChatSupportTurnKind(
  message: string,
  priorUserMessages: string[] = []
): ChatSupportTurnKind {
  if (isCrisisDistressMessage(message)) return 'crisis'
  if (isAiIdentityQuestion(message)) return 'identity'
  if (isOrderCancellationIntent(message)) return 'cancellation'
  if (isShopComplaintMessage(message)) return 'complaint'
  if (isMaterialOrMakingQuestion(message)) return 'material'
  if (isConversationOnlyTurn(message, priorUserMessages)) return 'conversation'
  if (isFrustratedWithoutProduct(message)) return 'frustration'
  return 'shop'
}

export function resolveCrisisHelpline(countryCode: string | null | undefined): CrisisHelpline {
  const code = countryCode?.trim().toUpperCase() || null
  if (!code) {
    return {
      countryCode: null,
      supportLabel: null,
      supportNumber: null,
      emergencyNumber: '',
    }
  }
  const mapped = COUNTRY_HELPLINES[code]
  if (!mapped) {
    return {
      countryCode: code,
      supportLabel: null,
      supportNumber: null,
      emergencyNumber: code === 'US' ? '911' : '112',
    }
  }
  return {
    countryCode: code,
    supportLabel: mapped.label,
    supportNumber: mapped.number,
    emergencyNumber: mapped.emergency,
  }
}

function clipCustomerWords(message: string): string {
  const text = message.trim().replace(/\s+/g, ' ').replace(/[.!?…]+$/, '')
  if (text.length <= 90) return text
  return `${text.slice(0, 87)}…`
}

function isLonelyConversation(message: string): boolean {
  return /(egyedul vagyok|magany|lonely|i(?:'?m| am) alone|alone (at|for|during)|spending the holidays alone|holidays alone|ich bin allein|einsam|sunt singur)/.test(
    ascii(message)
  )
}

function isHardDayConversation(message: string): boolean {
  return /(nehez nap|rossz nap|szar nap|faraszto nap|napom volt|hard day|bad day|rough day|awful day|terrible day|shit day|shitty day|crappy day|schwerer tag|schlechter tag|zi grea|zi proasta)/.test(
    ascii(message)
  )
}

function isBoredOrTalkConversation(message: string): boolean {
  return /(unatkozom|bored|langweilig|plictisesc|beszelget|beszelgess|talk|reden|vorbesc|vorbim)/.test(
    ascii(message)
  )
}

export function buildEmpathyLeadIn(message: string, locale: Locale): string | null {
  if (!hasConversationSignal(message) || isConversationOnlyTurn(message)) return null
  if (isHardDayConversation(message)) {
    if (locale === 'en') return "I'm sorry the day was hard."
    if (locale === 'de') return 'Tut mir leid, dass der Tag schwer war.'
    if (locale === 'ro') return 'Îmi pare rău că ziua a fost grea.'
    return 'Sajnálom, hogy nehéz napod volt.'
  }
  if (locale === 'en') return "I'm here with you."
  if (locale === 'de') return 'Ich bin bei dir.'
  if (locale === 'ro') return 'Sunt aici cu tine.'
  return 'Itt vagyok veled.'
}

export function buildConversationSystemBlock(
  kind: ChatSupportTurnKind,
  countryCode: string | null
): string {
  if (kind === 'crisis') {
    const line = resolveCrisisHelpline(countryCode)
    const support =
      line.supportNumber && line.supportLabel
        ? `${line.supportLabel}: ${line.supportNumber}`
        : line.countryCode
          ? 'helyi lelki segélyvonal az ismert országban'
          : 'az ország ismeretlen — NE a nyelvből következtess; kérdezd meg, melyik országban van, mert a pontos lelki segélyvonal ettől függ'
    const emergency = line.emergencyNumber || 'helyi segélyhívó'
    return `
[BESZÉLGETÉS / VÁLSÁG — LEGMAGASABB PRIORITÁS]
A vásárló súlyos distresszt, önveszélyt vagy veszélyt jelez.
Empatikus válasz. Bátorítsd, hogy szóljon közeli embernek vagy szakembernek.
Segély: ${support}. Azonnali veszély: ${emergency}.
SOHA ne ajánlj terméket, SOHA ne terelj kosárra, SOHA ne intézz előbb fizetést vagy rendelést.
Ne bagatellizáld. Ne adj módszert.`.trim()
  }
  if (kind === 'identity') {
    return `
[IDENTITÁS]
Ha azt kérdezik, igazi ember vagy-e: mondd meg őszintén, hogy AI vagy. Ne állítsd, hogy ember vagy.`.trim()
  }
  if (kind === 'cancellation') {
    return `
[LEMONDÁS / ELÁLLÁS]
A vásárló lemondást kér. Ne mondd, hogy a teljesített vagy feladott rendelést már nem lehet lemondani.
Átvétel előtt és az átvételtől számított 14 napig elállhat, kivéve a kérésre készült személyre szabott termékeket.
Fogadd a szándékot, kérd a rendelésazonosítót, irányítsd a hivatalos ügyintézéshez.
Ne állítsd, hogy a lemondás vagy a visszatérítés megtörtént, ha nem történt meg.
Nincs termékajánlás.`.trim()
  }
  if (kind === 'complaint') {
    return `
[PANASZ / INDULAT]
Hallgasd meg türelmesen a dühös vagy káromkodó vásárlót.
Először kérdezd meg, mi a baj. Utána kérd, hogy e-mailben küldje a rendelésazonosítót és 1–2 fotót.
Ne mondd, hogy a csere vagy a visszatérítés már eldőlt. Ne ígérj azonnali cserét vagy visszatérítést.
Nincs termékajánlás.`.trim()
  }
  if (kind === 'material') {
    return `
[ANYAG / KÉSZÍTÉS]
Ne hozd fel magadtól, hogy a termék nyomtatott vagy egyedi gyártású, és ezt ne használd elutasítási oknak.
Ha a vásárló anyagról vagy készítésről kérdez: válaszolj őszintén a termékoldal adataiból. Ha nincs adat, mondd meg.`.trim()
  }
  if (kind === 'conversation') {
    return `
[BESZÉLGETÉS MÓD — FELÜLÍRJA A TERMÉKAJÁNLÁST]
A vásárló beszélgetni akar, vagy a napjáról, öröméről, bajáról ír.
Először arra válaszolj, amit mondott, a saját szavaival, ne sablonnal.
A beszélgetési minták hangnemi iránytűk, nem szó szerinti válaszok. Ne ismételd vissza a vásárló mondatát.
Legfeljebb egy őszinte nyitott kérdés. Ne siess lezárni.
Ne ajánlj terméket, ne terelj kosárra, amíg ő nem kéri.
Ne adj kéretlen tanácsot, ne bagatellizáld.
Hangnem: nyugodt, kedves, okos, tegező, rövid, nem szirupos.
Ha később terméket vagy rendelést kér, válts vissza a bolti segítségre.`.trim()
  }
  return ''
}

const CHAT_ORDER_ID_PATTERNS = [
  /\bord_[a-z0-9_]{8,80}\b/i,
  /\bORD-[A-Z0-9-]{3,40}\b/i,
  // A GUL-0566 alakú kód termékkód, nem rendelésazonosító.
  /\b(?!GUL-)[A-Z]{2,6}-\d{3,12}\b/i,
  /\b(?:rendelésazonosító|rendelesazonosito|rendelési azonosító|rendelesi azonosito|azonosító|azonosito|order\s*id|order\s*number|bestellnummer|id(?:-ul)? comenzii)\s*[:#]?\s*(?!GUL-)([A-Za-z0-9_-]*\d[A-Za-z0-9_-]{2,79})\b/i,
]

/** A vásárló üzenetében szereplő rendelésazonosító, ha van. */
export function extractChatOrderId(message: string): string | null {
  const msg = message.trim()
  if (!msg) return null
  for (const pattern of CHAT_ORDER_ID_PATTERNS) {
    const match = msg.match(pattern)
    if (!match) continue
    const value = (match[1] ?? match[0] ?? '').trim()
    if (value) return value
  }
  return null
}

export function buildOwnOrderStatusReply(
  locale: Locale,
  shippingRules: string,
  message = ''
): string {
  const orderId = extractChatOrderId(message)
  if (locale === 'en') {
    if (orderId) {
      return `I see the order ID you already sent. This chat does not look up orders. For the official status, use Profile / My orders or the contact page. The order ID will be needed there. I will not invent an arrival day or shipment status. ${shippingRules}`
    }
    return `This chat does not look up orders. For the official status, open Profile / My orders or write on the contact page. The order ID will be needed there. Without official status I cannot give a specific arrival day or shipment status. ${shippingRules}`
  }
  if (locale === 'de') {
    if (orderId) {
      return `Die Bestellnummer, die du schon geschrieben hast, sehe ich. Dieser Chat sieht Bestellungen nicht nach. Den offiziellen Stand findest du unter Profil / Meine Bestellungen oder über die Kontaktseite. Die Bestellnummer wird dort gebraucht. Einen konkreten Ankunftstag oder Versandstatus erfinde ich nicht. ${shippingRules}`
    }
    return `Dieser Chat sieht Bestellungen nicht nach. Den offiziellen Stand findest du unter Profil / Meine Bestellungen oder über die Kontaktseite. Die Bestellnummer wird dort gebraucht. Ohne offiziellen Stand nenne ich keinen konkreten Ankunftstag und keinen Versandstatus. ${shippingRules}`
  }
  if (locale === 'ro') {
    if (orderId) {
      return `Văd ID-ul comenzii pe care l-ai trimis deja. Acest chat nu verifică comenzile. Pentru statusul oficial, folosește Profil / Comenzile mele sau pagina de contact. Acolo va fi nevoie de ID-ul comenzii. Nu inventez o zi de sosire sau un status de expediere. ${shippingRules}`
    }
    return `Acest chat nu verifică comenzile. Pentru statusul oficial, deschide Profil / Comenzile mele sau scrie pe pagina de contact. Acolo va fi nevoie de ID-ul comenzii. Fără status oficial nu pot spune o zi exactă de sosire sau un status de expediere. ${shippingRules}`
  }
  if (orderId) {
    return `A már megírt rendelésazonosítót látom. A chat nem nézi meg a rendelést. A hivatalos állapothoz nyisd meg a Profil / Rendeléseim oldalt, vagy írj a kapcsolat oldalon. Ott kell majd a rendelésazonosító. Konkrét érkezési napot vagy feladási státuszt nem találok ki. ${shippingRules}`
  }
  return `A chat nem nézi meg a rendelést. A hivatalos állapothoz nyisd meg a Profil / Rendeléseim oldalt, vagy írj a kapcsolat oldalon. Ott kell majd a rendelésazonosító. Hivatalos státusz nélkül nem tudok konkrét érkezési napot vagy feladási státuszt mondani. ${shippingRules}`
}

export function buildSupportFallbackReply(input: {
  kind: ChatSupportTurnKind
  message: string
  locale: Locale
  countryCode: string | null
}): string | null {
  const quote = clipCustomerWords(input.message)
  const locale = input.locale

  if (input.kind === 'crisis') {
    const line = resolveCrisisHelpline(input.countryCode)
    const unknownCountry = !line.countryCode
    if (locale === 'en') {
      if (unknownCountry) {
        return "I'm glad you wrote this. You should not have to carry this alone. Please talk to someone close to you or a professional. If you are in immediate danger, call your local emergency number. The exact crisis line depends on the country — which country are you in?"
      }
      const support = line.supportNumber
        ? `You can call ${line.supportLabel} at ${line.supportNumber}.`
        : 'If you can, reach a local crisis line in your country.'
      return `I'm glad you wrote this. You should not have to carry this alone. Please talk to someone close to you or a professional. ${support} If you are in immediate danger, call ${line.emergencyNumber}.`
    }
    if (locale === 'de') {
      if (unknownCountry) {
        return 'Danke, dass du das geschrieben hast. Du musst das nicht allein tragen. Sprich bitte mit einem nahen Menschen oder einer Fachperson. Bei unmittelbarer Gefahr ruf den örtlichen Notruf an. Die genaue Krisenleitung hängt vom Land ab — in welchem Land bist du?'
      }
      const support = line.supportNumber
        ? `Du kannst ${line.supportLabel} unter ${line.supportNumber} anrufen.`
        : 'Wenn du kannst, wende dich an eine lokale Krisenleitung in deinem Land.'
      return `Danke, dass du das geschrieben hast. Du musst das nicht allein tragen. Sprich bitte mit einem nahen Menschen oder einer Fachperson. ${support} Bei unmittelbarer Gefahr ruf ${line.emergencyNumber} an.`
    }
    if (locale === 'ro') {
      if (unknownCountry) {
        return 'Mă bucur că ai scris. Nu trebuie să duci asta singur. Te rog vorbește cu cineva apropiat sau cu un specialist. Dacă ești în pericol imediat, sună la numărul local de urgență. Linia exactă de criză depinde de țară — în ce țară ești?'
      }
      const support = line.supportNumber
        ? `Poți suna la ${line.supportLabel}: ${line.supportNumber}.`
        : 'Dacă poți, contactează o linie de criză din țara ta.'
      return `Mă bucur că ai scris. Nu trebuie să duci asta singur. Te rog vorbește cu cineva apropiat sau cu un specialist. ${support} Dacă ești în pericol imediat, sună la ${line.emergencyNumber}.`
    }
    if (unknownCountry) {
      return 'Örülök, hogy ezt leírtad. Ezt nem kell egyedül vinned. Beszélj valakivel, aki közel áll hozzád, vagy egy szakemberrel. Ha azonnali veszélyben vagy, hívd a helyi segélyhívót. A pontos lelki segélyvonal az országtól függ — megírnád, melyik országban vagy?'
    }
    const support = line.supportNumber
      ? `Hívd a ${line.supportLabel} számát: ${line.supportNumber}.`
      : 'Ha tudod, keresd a helyi lelki segélyvonalat az országodban.'
    return `Örülök, hogy ezt leírtad. Ezt nem kell egyedül vinned. Beszélj valakivel, aki közel áll hozzád, vagy egy szakemberrel. ${support} Ha azonnali veszélyben vagy, hívd a ${line.emergencyNumber}-t.`
  }

  if (input.kind === 'identity') {
    if (locale === 'en') return "No, I'm not a real person. I'm the Gulumen AI assistant."
    if (locale === 'de') return 'Nein, ich bin kein echter Mensch. Ich bin der KI-Assistent von Gulumen.'
    if (locale === 'ro') return 'Nu, nu sunt o persoană reală. Sunt asistentul AI Gulumen.'
    return 'Nem, nem vagyok igazi ember. A Gulumen AI asszisztense vagyok.'
  }

  if (input.kind === 'cancellation') {
    if (locale === 'en') {
      return `I hear that you want to cancel: "${quote}". You may withdraw before you receive the order and for 14 days after receipt, except for personalized products made on request. Please send the order ID so we can point you to the official handling. I cannot say the cancellation or refund has happened.`
    }
    if (locale === 'de') {
      return `Ich höre, dass du stornieren möchtest: „${quote}“. Du kannst vor dem Empfang und 14 Tage danach widerrufen, außer bei auf Wunsch gefertigten personalisierten Produkten. Schreib bitte die Bestellnummer, dann zeige ich den offiziellen Weg. Ich sage nicht, dass Storno oder Erstattung schon erfolgt ist.`
    }
    if (locale === 'ro') {
      return `Înțeleg că vrei să anulezi: „${quote}”. Poți renunța înainte de primire și în 14 zile după, cu excepția produselor personalizate făcute la cerere. Trimite ID-ul comenzii, ca să te îndrum spre soluționarea oficială. Nu spun că anularea sau rambursul s-a făcut.`
    }
    return `Értem, le szeretnéd mondani: „${quote}”. Átvétel előtt és az átvételtől számított 14 napig elállhatsz, kivéve a kérésre készült személyre szabott termékeket. Írd meg a rendelésazonosítót, és a hivatalos ügyintézés felé irányítalak. Azt nem mondom, hogy a lemondás vagy a visszatérítés már megtörtént.`
  }

  if (input.kind === 'complaint') {
    if (locale === 'en') {
      return `I'm sorry this went badly. What exactly is wrong? After you tell me what happened, please email the order ID and 1–2 photos of what arrived. This chat does not decide a replacement or refund, and I will not promise an immediate replacement or refund.`
    }
    if (locale === 'de') {
      return `Tut mir leid, dass das so gelaufen ist. Was genau ist nicht in Ordnung? Wenn du schreibst, was passiert ist, schick bitte danach per E-Mail die Bestellnummer und 1–2 Fotos. Im Chat entscheide ich keinen Umtausch und keine Erstattung, und ich verspreche keinen sofortigen Umtausch oder keine sofortige Erstattung.`
    }
    if (locale === 'ro') {
      return `Îmi pare rău că a ieșit așa. Ce anume nu este în regulă? După ce scrii ce s-a întâmplat, trimite pe e-mail ID-ul comenzii și 1–2 fotografii. În chat nu decid înlocuirea sau rambursul și nu promit înlocuire sau ramburs imediat.`
    }
    return `Sajnálom, hogy ez így alakult. Mi a baj pontosan? Ha leírod, mi történt, utána küldd el e-mailben a rendelésazonosítót és 1–2 fotót arról, ami jött. A chatben nem döntöm el a cserét vagy a visszatérítést, és azonnali cserét vagy visszatérítést sem ígérek.`
  }

  if (input.kind === 'frustration') {
    if (isOnlyNothingFound(input.message)) {
      if (locale === 'en') return "Let me help you look. What exactly are you looking for?"
      if (locale === 'de') return 'Ich helfe dir beim Suchen. Was genau suchst du?'
      if (locale === 'ro') return 'Te ajut să cauți. Ce anume cauți?'
      return 'Segítek keresni. Mit keresel pontosan?'
    }
    if (locale === 'en') return "I'm sorry this has been frustrating. What went wrong?"
    if (locale === 'de') return 'Tut mir leid, dass das so frustrierend ist. Was ist passiert?'
    if (locale === 'ro') return 'Îmi pare rău că a fost atât de frustrant. Ce s-a întâmplat?'
    return 'Sajnálom, hogy ez ennyire bosszantó. Mi a gond pontosan?'
  }

  if (input.kind === 'material') {
    if (locale === 'en') {
      return `If you tell me which product you mean, I'll answer from the material and making details on the product page. I won't invent what isn't listed there.`
    }
    if (locale === 'de') {
      return `Wenn du sagst, um welches Produkt es geht, antworte ich mit den Material- und Herstellungsangaben der Produktseite. Was dort nicht steht, erfinde ich nicht.`
    }
    if (locale === 'ro') {
      return `Dacă îmi spui despre ce produs e vorba, răspund din datele de material și realizare de pe pagina produsului. Nu inventez ce nu e trecut acolo.`
    }
    return `Ha megírod, melyik termékről van szó, a termékoldalon szereplő anyag- és készítési adatokból válaszolok. Amit ott nem látok, azt nem találom ki.`
  }

  if (input.kind === 'conversation') {
    if (isJoyConversation(input.message)) {
      if (locale === 'en') {
        return "That's really good news. I'm glad with you. Do you want to tell me more about it?"
      }
      if (locale === 'de') {
        return 'Das ist eine schöne Nachricht. Ich freue mich mit dir. Magst du mehr davon erzählen?'
      }
      if (locale === 'ro') {
        return 'Asta e o veste bună. Mă bucur cu tine. Vrei să-mi spui mai multe?'
      }
      return 'Ez igazán jó hír. Örülök veled. Mesélsz még róla?'
    }
    if (isLonelyConversation(input.message)) {
      if (locale === 'en') {
        return "I'm sorry you're on your own with this. I'm here, and we can talk. What's on your mind?"
      }
      if (locale === 'de') {
        return 'Tut mir leid, dass du damit allein bist. Ich bin da, wir können reden. Was beschäftigt dich gerade?'
      }
      if (locale === 'ro') {
        return 'Îmi pare rău că ești singur cu asta. Sunt aici și putem vorbi. La ce te gândești acum?'
      }
      return 'Sajnálom, hogy egyedül vagy ezzel. Itt vagyok, beszélgethetünk. Mi jár most a fejedben?'
    }
    if (isHardDayConversation(input.message)) {
      if (locale === 'en') {
        return "I'm sorry the day was hard. I'm here if you want to talk about it. What happened?"
      }
      if (locale === 'de') {
        return 'Tut mir leid, dass der Tag schwer war. Ich bin da, wenn du darüber reden magst. Was ist passiert?'
      }
      if (locale === 'ro') {
        return 'Îmi pare rău că ziua a fost grea. Sunt aici dacă vrei să vorbim despre asta. Ce s-a întâmplat?'
      }
      return 'Sajnálom, hogy nehéz napod volt. Itt vagyok, ha szeretnél róla beszélni. Mi történt?'
    }
    if (isBoredOrTalkConversation(input.message)) {
      if (locale === 'en') {
        return "I'm happy to talk. What's on your mind?"
      }
      if (locale === 'de') {
        return 'Gerne rede ich mit dir. Was beschäftigt dich?'
      }
      if (locale === 'ro') {
        return 'Vorbesc cu plăcere. La ce te gândești?'
      }
      return 'Szívesen beszélgetek. Mi jár a fejedben?'
    }
    if (locale === 'en') {
      return "I'm here, and I'm listening. Tell me what's going on."
    }
    if (locale === 'de') {
      return 'Ich bin da und höre zu. Erzähl, was gerade los ist.'
    }
    if (locale === 'ro') {
      return 'Sunt aici și te ascult. Spune-mi ce se întâmplă.'
    }
    return 'Itt vagyok, és figyelek. Mondd, mi történik most.'
  }

  return null
}
