/**
 * A storefront recommendation must be driven by the latest customer's intent,
 * not by a token merely matching the catalog. Unknown/ambiguous = conversation.
 * These rules are multilingual, cheap and deliberately conservative.
 */
export function normalizeChatIntent(message: string): string {
  return message.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss')
    .replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
}

const PRODUCT_NOUN = /\b(?:termek\w*|aru\w*|ajandek(?!pont)\w*|lampa\w*|taska\w*|vaza\w*|kepkeret\w*|tarto\w*|allvany\w*|polc\w*|akaszto\w*|rendezo\w*|disz\w*|dekor\w*|kaspo\w*|cserep\w*|doboz\w*|lapato?\w*|kiszuro\w*|kekszvago\w*|vizibicikli\w*|karora\w*|asztali ora\w*|kulcstarto\w*|telefon\w*|kabel\w*|tolto\w*|product\w*|item\w*|gift(?! points?)\w*|lamp\w*|bag\w*|vase\w*|frame\w*|holder\w*|stand\w*|organizer\w*|shelf|shelves|hook\w*|decor\w*|pot\w*|box\w*|scoop\w*|cutter\w*|charger\w*|cable\w*|watch\w*|produkt\w*|geschenk\w*|\w*lampe\w*|tasche\w*|vasen?|rahmen\w*|halter\w*|regal\w*|haken\w*|deko\w*|schachtel\w*|produs\w*|cadou\w*|lamp\w*|geanta\w*|vaz\w*|rama\w*|suport\w*|raft\w*|carlig\w*|decor\w*|cuti\w*)\b/

const EXPLICIT_PURCHASE = /\b(?:vasarolni|venni|vegyek|vegyunk|rendelni|megvenni|megvasarolni|mit vegyek|mit adjak|buy|purchase|order (?:a|an|some|the)|kaufen|bestellen|cumpar\w*|comand\w*)\b/
const ACQUIRE = /\b(?:keresek|keresunk|keresnek|szeretnek|szeretnem|kell|kellene|kene|mutass\w*|mutasd|mutatnal|nezek|neznek|ajanlj\w*|ajanlanal|ajanlasz|javasolj\w*|javasolnal|looking for|searching for|i need|i want|i would like|show me|find me|recommend\w*|suggest\w*|(?:ich )?(?:suche|brauche|mochte)|zeig\w*|empfeh\w*|caut|vreau|am nevoie|arata\w*|recomand\w*|gaseste)\b/
const CATALOG_REFERENCE = /\b(?:van nalatok|kaphato nalatok|nalatok kaphato|mit arultok|mit forgalmaztok|mit kinaltok|mi van a kinalatban|milyen termek\w* (?:van\w*|kaphato|arultok)|a boltban (?:kaphato|van)|do you (?:sell|stock|carry)|what (?:products|items) do you (?:have|sell)|what(?:'s| is) (?:in your store|available in your shop)|verkauft ihr|welche produkte (?:habt|verkauft) ihr|vindeti|ce produse (?:aveti|vindeti))\b/
const PRODUCT_PROPERTY = /\b(?:mennyibe kerul|mennyi az ara|ar(?:a|at)?|meret\w*|mekkora|hany (?:cm|mm)|anyag\w*|mibol keszult|mibol van|szin\w*|raktaron|keszleten|elerheto|kaphato|mekkora|how (?:much|big|large|tall|wide|heavy)|price|cost|size|dimension\w*|material|made of|colou?r\w*|in stock|available|was kostet|preis|grosse|masse|abmessung\w*|material|farbe\w*|auf lager|verfugbar|cat costa|pret\w*|dimensiun\w*|marime|culoar\w*|material|pe stoc|disponibil\w*)\b/
const PROPERTY_QUESTION = /\b(?:mennyibe kerul|mennyi az ara|mekkora|milyen (?:a |az )?(?:meret|szin|anyag)|mibol (?:keszult|van)|hany (?:cm|mm)|van (?:belole|ebbol|abbol)|raktaron van|keszleten van|elerheto|kaphato|how (?:much|big|large|tall|wide|heavy)|what (?:size|colou?r|material|price)|is (?:it|this|that) (?:available|in stock)|was kostet|wie (?:gross|viel|schwer)|welche (?:farbe|grosse)|auf lager|cat costa|ce (?:dimensiune|culoare|material)|este (?:disponibil|pe stoc))\b/
const GIFT_OCCASION = /\b(?:ajandek(?!pont)\w*|gift(?! points?)\w*|geschenk\w*|cadou\w*|szuletesnap\w*|szulinap\w*|karacsony\w*|nevnap\w*|birthday|christmas|geburtstag\w*|weihnacht\w*|craciun\w*)\b/
const GENERIC_SHOP_REQUEST = /^(?:(?:kerlek|please|bitte|te rog)\s+)?(?:ajanlj(?:al)? valami(?:t)?|ajanlj termekeket|mit vegyek|mit adjak|mit ajanlasz|mit tudsz ajanlani|recommend (?:me )?(?:something|a product|products)|what (?:should i buy|do you recommend)|show me (?:some )?products|empfiehl mir etwas|was empfiehlst du|recomanda-mi ceva|ce recomanzi)(?:\s+(?:kerlek|please|bitte|te rog))?[?.!]*$/
const EXPLICIT_BUY_REQUEST = /\b(?:szeretnek (?:venni|vasarolni|rendelni)|(?:tudnek|akarok|lehet) (?:venni|vasarolni|rendelni)|i (?:want|would like|need) to (?:buy|purchase|order)|can i (?:buy|purchase|order)|ich mochte (?:\w+ ){0,5}(?:kaufen|bestellen)|kann ich (?:\w+ ){0,5}(?:kaufen|bestellen)|vreau sa (?:cumpar|comand))\s+\S|\bich mochte (?:\w+ ){0,5}(?:kaufen|bestellen)[?.!]*$/
const SHOP_NOUN_QUERY = /^(?:[a-z0-9-]+\s+){0,3}(?:lampa\w*|taska\w*|vaza\w*|kepkeret\w*|tarto\w*|allvany\w*|polc\w*|akaszto\w*|kulcstarto\w*|kekszvago\w*|kaspo\w*|telefon\w*|tolto\w*|kabel\w*|lamp\w*|bag\w*|vase\w*|frame\w*|holder\w*|stand\w*|shelf|hook\w*|tasche\w*|rahmen\w*|regal\w*|rama\w*|suport\w*|geanta\w*)[?.!]*$/

// Explicitly opting out or changing to conversation beats catalog/history signals.
export function declinesProductRecommendations(message: string): boolean {
  const s = normalizeChatIntent(message)
  return /\b(?:ne (?:ajanl\w*|javasol\w*|mutass\w*|tukmal\w*|reklamoz\w*)|nem (?:kerek|kertem|keresek|akarok|szeretnek) (?:\w+ ){0,3}(?:termek\w*|ajanlat\w*|ajanlast|vasarolni|venni|rendelni)|nincs szuksegem (?:\w+ ){0,2}(?:termek\w*|ajanl\w*)|csak (?:beszelgetni|beszelni|megbeszelni|tarsalogni)|csak egy kerdes|ne adj el|hagyjuk (?:a )?(?:termek\w*|vasarlast)|(?:do not|don't|dont|stop|no more) (?:recommend\w*|suggest\w*|show\w*|push\w*|sell\w*|product recommendations|product suggestions)|(?:i (?:don't|do not|dont) (?:want|need)|no) (?:any )?(?:products|recommendations|suggestions|shopping)|(?:i )?just want to (?:talk|chat|discuss)|let's (?:just )?(?:talk|chat)|keine (?:produkt\w*|empfehl\w*|werbung)|nicht (?:empfehlen|kaufen)|nur (?:reden|sprechen|plaudern)|bitte nicht (?:empfehlen|verkaufen)|nu (?:vreau|doresc|am nevoie de) (?:\w+ ){0,2}(?:produse|recomandari|cumpar\w*)|nu (?:imi |mi )?recomanda\w*|doar (?:sa )?(?:vorbim|vorbesc|discutam))\b/.test(s)
}

/**
 * Generic advice, feedback and discussion, even if they mention a product.
 * A clear catalog reference can still be answered when it's a factual catalog
 * question; explicit no-recommendation requests can never trigger product cards.
 */
function isDiscussionOrAdvice(s: string): boolean {
  return /\b(?:beszelget\w*|beszelni|beszelhetunk|beszeljunk|beszelj (?:nekem |arrol )?|megbeszel\w*|mit gondolsz|mi a velemenyed|velemenyem|az ai|az asszisztens|tukmal\w*|idegesit\w*|frusztral\w*|nem tetszik|nem jo|kaptam|van otthon|szeretem|nem szeretem|hogy vagy|mi ujsag|meselj\w*|mutasd meg hogyan|hogyan (?:mukodik|keszit\w*|javits\w*|csinal\w*|tanul\w*|szerel\w*|ir\w*|szamol\w*)|what do you think|how are you|tell me about|let'?s discuss|discuss|talk about|chat about|i (?:already have|have|got|like|love|hate|think)|my \w+ (?:is|was)|how (?:does|do i|to|can i) (?:make|build|repair|fix|learn|cook|write|work)|(?:recommend|suggest) (?:a )?(?:recipe|film|movie|song|book to read|exercise|workout)|was denkst du|was meinst du|wie geht es dir|erzahle\w*|unterhalten|daruber sprechen|ich (?:mag|habe|finde)|wie (?:funktioniert|mache|repariere)|ce parere ai|ce crezi|ce faci|povesteste\w*|vorbim|vorbesc|discutam|discut\w*|am primit|imi place|cum (?:functioneaza|fac|repar|invat))\b/.test(s)
}

export function hasExplicitCatalogIntent(message: string): boolean {
  const s = normalizeChatIntent(message)
  if (s.length < 2 || declinesProductRecommendations(s)) return false
  // Explicit catalog questions (even if expressed as an opinion) need real data.
  if (/\bgul-\d{3,}\b/.test(s) && !isDiscussionOrAdvice(s)) return true
  if (CATALOG_REFERENCE.test(s) && !isDiscussionOrAdvice(s)) return true
  if (isDiscussionOrAdvice(s)) return false
  if (GENERIC_SHOP_REQUEST.test(s) || EXPLICIT_BUY_REQUEST.test(s) ||
      /\b(?:kerek|kernek|szeretnek) (?:egy |nehany )?termekajanlas\w*\b/.test(s)) return true
  const noun = PRODUCT_NOUN.test(s)
  if (noun && (ACQUIRE.test(s) || EXPLICIT_PURCHASE.test(s) || PROPERTY_QUESTION.test(s) ||
      /\b(?:do you have|what (?:\w+ ){0,4}do you have|habt ihr|haben sie|aveti|(?:van|vannak) (?:\w+ ){0,4}nalatok|van (?:lampa|vaza|taska|kepkeret|polc)tok)\b/.test(s))) return true
  if (GIFT_OCCASION.test(s) && (EXPLICIT_PURCHASE.test(s) || ACQUIRE.test(s))) return true
  if (/^(?:ajandek|gift|geschenk|cadou)\s+(?:a |az |for |fur |pentru )?.{2,60}$/.test(s) &&
      !/\b(?:kaptam|received|got|bekommen|primit)\b/.test(s)) return true
  // Short, recognizable shopping-style product names, not arbitrary keywords.
  if (SHOP_NOUN_QUERY.test(s) && !/\b(?:mi|miert|hogyan|mikor|what|why|how|was|warum|wie|ce|cum|de ce)\b/.test(s)) return true
  return false
}

export function isAmbiguousGenericShopRequest(message: string): boolean {
  const s = normalizeChatIntent(message)
  // "Show me products" or "ajánlj termékeket" explicitly switches to the
  // shop, even after an unrelated discussion. Only unspecific advice is ambiguous.
  return GENERIC_SHOP_REQUEST.test(s) &&
    !/\b(?:termek\w*|products?\b|produkte\w*|produse\w*)\b/.test(s)
}

/** Factual questions that clearly refer to the current or just-shown item. */
export function isCatalogPropertyFollowUp(message: string): boolean {
  const s = normalizeChatIntent(message).replace(/[?.!,]+$/g, '').trim()
  if (isDiscussionOrAdvice(s)) return false
  // A standalone price question after a recommendation can refer to it; a
  // newly named subject ("Mennyibe kerül a buszjegy?") cannot.
  return /^(?:(?:es |and |und |si )?)(?:mennyibe kerul(?: ez| az| ez a termek| az a termek)?|mennyi az ara(?: ennek| annak)?|mekkora(?: ez| az)?|milyen (?:meretben|anyagbol|szinben)(?: van| keszult| kaphato| elerheto)?|mibol (?:keszult|van)(?: ez| az)?|(?:van|kaphato) (?:belole|ebbol|abbol)(?: (?:piros|kek|zold|feher|fekete|rozsaszin)\w*)?|(?:raktaron|keszleten) van(?: ez| az)?|meret|szin|ar|how much(?: is (?:it|this|that))?|how (?:big|large|tall|wide|heavy) is (?:it|this|that)|what (?:size|colou?r|material|price)(?: is (?:it|this|that))?|is (?:it|this|that) (?:available|in stock)|price|size|colou?r|was kostet (?:es|das|dieses produkt)|wie (?:gross|viel|schwer) ist (?:es|das)|welche (?:farbe|grosse)|farbe|preis|grosse|cat costa(?: acesta| asta| produsul)?|ce (?:dimensiune|culoare|material)(?: are)?|este (?:disponibil|pe stoc)|pret|culoare|dimensiune)$/.test(s)
}

/**
 * The item context is for answering a question about it, not promoting it.
 * A request declining recommendations may still contain a factual item question.
 */
export function isContextualProductQuestion(message: string): boolean {
  const s = normalizeChatIntent(message)
  if (isCatalogPropertyFollowUp(s)) return true
  if (/^(?:mennyibe kerul|mekkora|milyen (?:a )?(?:meret|szin|anyag))(?: ez| az)? a termek[?.!]*$/.test(s)) return true
  if (declinesProductRecommendations(s) && s.split(/[,;.!?]/).some(isCatalogPropertyFollowUp)) return true
  if (/\b(?:mit (?:lehet tudni|tudsz) (?:errol|a termekrol)|meselj (?:errol|a termekrol)|tell me about (?:this|that|the) (?:product|item)|details about (?:this|that)|erzahl mir (?:etwas )?uber dieses produkt|spune-mi despre acest produs)\b/.test(s)) return true
  return PRODUCT_PROPERTY.test(s) && /\b(?:ez a termek|ezt a termeket|ennek a termeknek|ebbol a termekbol|this product|this item|that product|that item|dieses produkt|dieser artikel|acest produs)\b/.test(s)
}

/** A clear, short purchase/selection reference, not any occurrence of "this". */
export function isCatalogItemReferenceFollowUp(message: string): boolean {
  const s = normalizeChatIntent(message).replace(/[?.!,]+$/g, '').trim()
  if (declinesProductRecommendations(s) || isDiscussionOrAdvice(s)) return false
  return /^(?:(?:az )?(?:ezt|azt|elobbit|elobbi termeket|ezt a termeket|azt a termeket) (?:kerem|szeretnem|megvennem|megveszem)(?: (?:a )?kosarba)?|(?:i (?:want|would like|will take|will buy)|take|buy|add) (?:that one|this one)(?: to (?:the|my) cart)?|(?:ich mochte|ich nehme|ich kaufe) (?:diesen|dieses)(?: (?:produkt|artikel))?(?: in den warenkorb)?|(?:vreau|cumpar) (?:acela|aceea|acest produs)(?: in cos)?)$/.test(s)
}

export function isCatalogConstraintFollowUp(message: string): boolean {
  const s = normalizeChatIntent(message)
  if (declinesProductRecommendations(s) || isDiscussionOrAdvice(s)) return false
  return /^(?:(?:es |and |und |si )?)(?:(?:inkabb |preferably |lieber |mai bine )?(?:piros\w*|kek\w*|zold\w*|feher\w*|fekete\w*|rozsaszin\w*|red|blue|green|white|black|pink|rot|blau|grun|weiss|schwarz|rosa|rosu|albastru|verde|alb|negru|roz)(?: szinben)?|(?:legfeljebb |max(?:imum)? |under |below |up to |unter |bis |sub )?\d[\d .]*(?:\s*(?:ft|forint|eur|euro|lei|ron|€))(?:\s+(?:alatt|korul|ig|koruli|maximum|max))?|(?:anyamnak|anyanak|anyunak|apamnak|apanak|felesegemnek|ferjemnek|gyereknek|for my (?:mom|mother|dad|father|wife|husband|child)|fur meine[nr]? (?:mutter|vater|frau|mann|kind)|pentru (?:mama|tata|sotie|sot|copil)))[?.!]*$/.test(s)
}
