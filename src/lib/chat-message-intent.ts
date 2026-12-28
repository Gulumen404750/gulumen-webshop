/**
 * Közös üzenetfelismerők a webshop chathez.
 * A termékkeresés, a beszélgetésmód és a válaszíró ugyanezt használja,
 * hogy ugyanaz a mondat mindenhol ugyanazt jelentse.
 */

function normalize(message: string): string {
  return message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`´]/g, "'")
    .toLowerCase()
    .trim()
}

const FED_UP =
  /\b(elegem van|fed up|sick of|die nase voll|m-am saturat)\b/

const NOTHING_FOUND =
  /(nem talalok semmi|can'?t find anything|cannot find anything|finde (hier )?nichts|nu gasesc nimic)/

/** A teljes üzenet csak annyi, hogy nem talál semmit: nincs benne termék vagy megajándékozott. */
const ONLY_NOTHING_FOUND =
  /^(elegem van[\s,.!-]*)?((es|de|itt|mar|meg|sajnos|egyszeruen|i|i'm|im|just|here|ich|aici)\s+)*(nem talalok (itt |mar )*semmit?|(can'?t|cannot) find anything|finde (hier )?nichts|nu gasesc nimic)(\s+(itt|nalatok|jot|erdekeset|a webshopban|a boltban|az oldalon|ezen az oldalon|here|on this site|in this shop|in your shop|hier|aici))*[\s.!?…]*$/

const GIFT_RECIPIENT = new RegExp(
  '\\b(' +
    [
      'asszony\\w*',
      'feleseg\\w*',
      'ferje\\w*',
      'parom\\w*',
      'baratnom\\w*',
      'baratom\\w*',
      'any(?:am|ank|uka|uci|os)\\w*',
      'any(?:a|u)(?:nak|mnak|knak)?',
      'ap(?:am|ank|uka|uci|os)\\w*',
      'ap(?:a|u)(?:nak|mnak|knak)?',
      'mam(?:am|anak|inak)\\w*',
      'nagy(?:mama|papa|szul|i(?:m|nak))\\w*',
      'gyer(?:ek|mek)\\w*',
      'fiam\\w*',
      'lanyom\\w*',
      'unoka\\w*',
      'testver\\w*',
      'noverem\\w*',
      'hugom\\w*',
      'batyam\\w*',
      'ocsem\\w*',
      'kolleg\\w*',
      'fonok\\w*',
      'szuleim\\w*',
      'neki(?:k)?',
      'wife',
      'husband',
      'mom',
      'mum',
      'mother',
      'dad',
      'father',
      'girlfriend',
      'boyfriend',
      'kids?',
      'child(?:ren)?',
      'son',
      'daughter',
      'colleague',
      'friend',
      'him',
      'her',
      'meine[rnm]? (?:frau|mann|mutter|vater|freundin|freund|kind|tochter|sohn)',
      'mutter',
      'freundin',
      'kollegin',
      'sotie\\w*',
      'sotul\\w*',
      'mama',
      'tata',
      'prieten\\w*',
      'copil\\w*',
      'coleg\\w*',
    ].join('|') +
    ')\\b'
)

const PRODUCT_WISH =
  /\b(keres\w*|kellene|kene|vennek|venni|mit vegyek|mit adjak|ajandek(?!pont)\w*|ajanl\w*|lamp(?:a|at|ak|akat|as)?|taska\w*|kozott|kozt|kozul|looking for|gift(?! ?points?)\w*|recommend\w*|suche|geschenk\w*|caut|cadou\w*)\b/

/** Elege van a keresésből ÉS kiderül, kinek keres: együttérző ajándékajánlás. */
export function isEmpathicGiftAsk(message: string): boolean {
  const text = normalize(message)
  return (FED_UP.test(text) || NOTHING_FOUND.test(text)) && GIFT_RECIPIENT.test(text)
}

/** „Nem találok semmit” minden más nélkül: vissza kell kérdezni, mit keres. */
export function isOnlyNothingFound(message: string): boolean {
  return ONLY_NOTHING_FOUND.test(normalize(message))
}

/**
 * Elege van, de nem kér terméket és nem ajándékoz: együttérzés és kérdés, kártya nélkül.
 * A puszta „nem találok semmit” is ide tartozik.
 */
export function isFrustratedWithoutProduct(message: string): boolean {
  if (isEmpathicGiftAsk(message)) return false
  if (isOnlyNothingFound(message)) return true
  const text = normalize(message)
  return FED_UP.test(text) && !PRODUCT_WISH.test(text)
}

export function mentionsShipping(message: string): boolean {
  return /\b((?:ki|haz|hazhoz)?szallitas\w*|shipping|delivery|versand\w*|lieferung\w*|livrare\w*|futar\w*)\b/.test(
    normalize(message)
  )
}

/** „Mennyi a szállítás?”: a díjat kérdezi, erre a szerver válaszol. */
export function isShippingFeeQuestion(message: string): boolean {
  if (mentionsReturnOrRefund(message)) return false
  const text = normalize(message)
  if (/\b(postakoltseg\w*|(?:ki)?szallitasi (?:dij|koltseg)\w*|versandkosten|shipping (?:cost|fee|price)s?|delivery (?:cost|fee|price)s?)\b/.test(text)) {
    return true
  }
  return (
    mentionsShipping(message) &&
    !/\b(mennyi ido\w*|hany nap\w*|meddig|mikor|how long|how many days|wie lange|cat dureaza)\b/.test(text) &&
    /\b(mennyi|mennyibe|mennyiert|dij\w*|koltseg\w*|ara|how much|costs?|price|fee|was kostet|kostet|kosten|wie viel|cat costa|costa|cost|pretul)\b/.test(text)
  )
}

/** Terméket keres vagy listát kér, nem egy termék részleteire kíváncsi. */
export function isProductListAsk(message: string): boolean {
  const text = normalize(message)
  if (
    /\b(mibol|anyag\w*|mekkora|meret\w*|milyen (?:magas|szeles|nehez|hosszu)|hany (?:cm|mm|gramm)|mennyibe|mennyi az? ara|mikor|hogyan|mire jo|material|made (?:of|from)|size|how (?:big|tall|wide|much|do|does)|price|woraus|wie (?:gross|hoch|viel)|din ce|cat costa)\b/.test(
      text
    )
  ) {
    return false
  }
  if (NOTHING_FOUND.test(text)) return true
  if (
    /\b(keres\w*|kellene|kene|kerek|kernek|mutas\w*|szeretnek|vennek|van|vannak|kaphato\w*|looking for|show me|i want|i need|do you have|ich suche|suche|zeig\w*|habt ihr|gibt es|caut|vreau|aveti)\b/.test(
      text
    )
  ) {
    return true
  }
  return !text.includes('?') && text.split(/\s+/).length <= 4
}

/** Visszaküldés, visszatérítés: ajándék szó mellett sem ajánlunk terméket. */
export function mentionsReturnOrRefund(message: string): boolean {
  return /\b(visszakuld\w*|visszaterit\w*|visszakap\w*|visszavalt\w*|vissza\s+(?:\w+\s+){0,2}(?:kuld\w*|adni|valtani)|refund\w*|return(?:s|ed|ing)?|money back|ruckgabe|ruckerstattung|zuruckschick\w*|zuruckgeb\w*|retoure\w*|retur\w*|ramburs\w*)\b/.test(
    normalize(message)
  )
}

const RECOMMENDATION_ASK =
  /\b(ajandek(?!pont)\w*|ajanl(?:j|asz|otok|anal|jatok)|mit (?:adjak|vegyek)|keresek|gift(?! ?points?)s?|recommend|suggest|looking for|geschenk\w*|empfiehl\w*|empfehl\w*|cadou\w*|recomand\w*|recomanzi)\b/

const BREAKAGE =
  /\b(torott\w*|eltort\w*|osszetort\w*|letort\w*|serult\w*|repedt\w*|megrepedt\w*|hibas\w*|broken|damaged|defective|cracked|kaputt\w*|beschadigt\w*|defekt\w*|spart\w*|stricat\w*|deteriorat\w*)\b/

const RECEIVED =
  /\b(kuldt\w*|kaptam|kaptunk|erkez\w*|megerkez\w*|megjott|jott|szallitas\w*|kiszallitas\w*|futar\w*|csomag\w*|kicsomagol\w*|rendeltem|arrived|received|delivered|shipped|you sent|in the mail|angekommen|geliefert|erhalten|bekommen|a ajuns|am primit)\b/

/**
 * Törött vagy sérült áru. Ha a vásárló közben ajánlást kér, a puszta „broken”
 * nem panasz (a felesége régi tartója törött), csak ha kapta vagy küldtük.
 */
export function reportsDamagedDelivery(message: string): boolean {
  const text = normalize(message)
  if (!BREAKAGE.test(text)) return false
  if (RECEIVED.test(text)) return true
  if (RECOMMENDATION_ASK.test(text)) return false
  return /\b(serult\w*|hibas termek\w*|broken|damaged|defective)\b/.test(text)
}
