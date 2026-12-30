# Gulumen AI – aktuális beszélgetési szándék és termékajánlás

## A hiba oka és a javított szabály

| Régi működés | Új működés |
| --- | --- |
| A termékkereső minden értelmes szót termékkeresésnek tekintett. Ha nem volt egyezés, népszerű termékek jöttek alternatívaként. | Csak egyértelmű vásárlási/termékkeresési kérés, célzott terméktény vagy konkrét, még aktív vásárlási folytatás indít keresést. A bizonytalan és hétköznapi üzenet beszélgetés marad. |
| A puszta „ajándék”, „karácsony”, „lámpa”, „szeretnék” és más szavak önmagukban reklámot válthattak ki. | Nyelv- és szándékfüggő, konzervatív felismerés magyarul, angolul, németül, románul. Elutasítás, panasz, témaváltás és általános kérdések nem kapnak ajánlást. |
| A kliens az összes korábbi üzenet közt megkereste az utolsó termékkártyákat, lazán visszautaló szavak újra előhívhatták őket. | Csak az utolsó asszisztensi kör kártyái maradnak visszautalási kontextusban, és a szerver is megköveteli a folytonos vásárlási témát, illetve egyértelmű visszautalást. |
| A kézikönyv visszatéréskor, első látogatáskor, bizonytalan böngészésnél, dicséretnél, „majd később” és „csak nézelődöm” esetén is eladási ötleteket, kedvezményt vagy terelést szorgalmazott. | A kézikönyv ezeket kiveszi, normál beszélgetést és tényszerű válaszokat ír elő. Az ügyfélszolgálati és biztonsági szabályok maradnak. |
| A teljes RAG katalógustudás és a megnyitott termékoldal adatai a szándéktól függetlenül bekerülhettek. | A katalógusrekordok csak egyértelmű vásárlási kérésben kereshetők. A megnyitott termék adatai csak róla szóló konkrét kérdéshez használhatók, más termék ajánlása nélkül. |
| Ha az AI nem válaszolt, a kliens és a szerver általános vásárlásra terelő sablont is adhatott. | Semleges, lokalizált üdvözlés és korlátozott elérhetőségről őszintén tájékoztató szöveg. Az ügyintézési fallback változatlan. |

A /api/chat a kézikönyv, a mentett admin rendszerprompt és a tudásbázis után, a végső nyelvi szabály előtt minden körben egyértelmű üzemmódot ad a modellnek. Beszélgetés módban kötelező a tényleges témára válaszolni reklám, terméklista, kedvezmény és vásárlásra terelés nélkül. Így a régebben mentett, jóváhagyott rendszerprompt sem írhatja felül az aktuális szándékot. A globális SYSTEM_PROMPT_REVISION értéke szándékosan változatlan: nem állítjuk vissza és nem írjuk felül az adminisztrátor egyedileg mentett beállításait.

A szándékkapu determinisztikus, nincs külön fizetős osztályozó vagy új modell. Nem módosul a katalógus, ár, készlet, kosár, rendelés, fizetés, jogosultság, locale- és biztonsági logika vagy az aukciós képfelismerés. A pontosan keresett terméket továbbra is az aktív katalógusból ellenőrizzük; hiányzó találatnál a korábban jóváhagyott, külön jelölt alternatívák csak kifejezett kereséshez jelennek meg.

## Teszt és határ

A regressziós tesztek az élesben használt POST /api/chat kezelőt futtatják próbakatalógussal, mockolt AI-válasszal (nem fizetős hívással) és kulcs nélküli fallbackkel. A termékkártya, újrakeresés, visszautalás, nyelv és aktuális termékoldali kontextus ellenőrizve. A tényleges távoli modell generatív szövege nem garantálható kizárólag mintatesztekkel; a termékkártyák szerveroldali tiltása determinisztikus. Éles adat- vagy beállításmódosításra nincs szükség a fejlesztői tesztekhez.
