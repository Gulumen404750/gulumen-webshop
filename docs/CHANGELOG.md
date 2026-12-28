# Változásnapló (projekt szint)

Formátum: dátum – rövid leírás.

## 2026-12-28 (Empatikus webshop chat – együttérző keresés, szállításos ajándék, panasz)

- Az „Elegem van, nem találok semmit az asszonynak” és közeli változatok együttérző ajánlást kapnak valódi kártyákkal.
- Ajándékkérés és „szállítás” egy mondatban: kártyalista, utána külön bekezdésben a bolti szállítási szöveg (25 000 Ft). A puszta szállítási kérdés kártya nélkül marad.
- A #17 ágon a törött / sérült / hibás / reklamáció panaszok zárolt választ kapnak: előbb mi a baj, aztán e-mailben azonosító és fotó.
- A „Milyen anyagból készülnek a termékeitek?” név nélküli anyagkérdés, nem hiányzó termék. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – Claude review: szerveres ajánlás, rendelés, panasz)

- Ajánláskérésnél a szerver írja a bevezetőt, a listát és a kérdést; a szavas névszűrés kikerült. A „helyette” a korábbi kártyákat kihagyja, ha a `priorProductIds` megvan.
- A „Hol tart / Hol jár / Megjött már / Feladtátok már / Mi van a rendelésemmel?” zárolt szerverválaszt kap. Azonosító nélkül a Profil / Rendeléseim és a kapcsolat oldal a következő lépés.
- Panasznál a fotó és az azonosító e-mailben küldendő. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – hol tart, kitalált név folyó szövegben)

- A „Hol tart a rendelésem?” saját rendelésállapot: a chat nem ígér utánanézést, azonosítóval nem kérdez újra.
- Ajánláskérésnél a nem katalógusbeli, folyó szövegben írt kitalált terméknév sem marad a válaszban. A tiszta bevezető megmarad. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – egy névellenőrző, rendelés, panasz)

- A chatválasz terméknév-ellenőrzése egy helyen van: `chat-reply-product-guard`. A régi `chat-reply-product-names` kikerült.
- Saját rendelés állapotánál a chat nem ígéri, hogy megnézi a rendelést; a hivatalos ügyintézésre mutat. Ha az azonosító már szerepel, nem kéri újra.
- Panasznál előbb megkérdezi, mi a baj, aztán kéri a rendelésazonosítót és a fotót. Csere vagy visszatérítés nincs eldöntve, azonnali ígéret nincs.
- A magyar lemondás továbbra is említi a kérésre készült személyre szabott termékek kivételét. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – birtokos érkezés, lemondás, panasz)

- A „Mikor érkezik a lámpám?” saját rendelésállapot: rendelésazonosítót kér, kitalált érkezési ablak nélkül. Az „I would like to order a lamp” továbbra is termékút.
- Feladott rendelés lemondásánál a szerver a 14 napos elállási szabályt adja, és nem állítja, hogy a lemondás már nem lehetséges vagy már megtörtént.
- Panasznál empátia, rendelésazonosító és fotó e-mailben; nincs azonnali csere- vagy visszatérítés-ígéret. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – kártyanév és rendelésállapot)

- Ha a modell a visszaadott kártyáktól eltérő terméknevet ír, a szerver a kártyák pontos neveiből épít rövid választ. A kötőjeles név (pl. „Szalvéta tartó – körök”) egyben marad.
- Saját rendelés érkezése vagy holléte: rendelésazonosítót kér, általános 24–48 órás feladási szabályt mond, kitalált napot vagy státuszt nem. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – angol beszélgetés és anyagkérdés)

- Három angol beszélgetős mondat („want someone to talk to”, „spending the holidays alone”, „crappy day”) beszélgetésmód, termékkártya nélkül. Az „I would like to order a lamp” és a vegyes „looking for a lamp” továbbra is termékút.
- Név nélküli anyag-/készítéskérdés nem csatol termékkártyát. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat – maradék javítás)

- A saját angol rendelés („my lamp order”, „I ordered”) nem kap termékkártyát. Az „I would like to order a lamp” továbbra is vásárlási szándék.
- Ismeretlen országnál a válságválasz nem a nyelvből választ számot: helyi segélyhívót javasol, és megkérdezi az országot. Ismert Magyarországnál megmarad a 116-123 és a 112.
- A beszélgetési tartalékválasz nem ismétli vissza a vásárló mondatát; a minták hangnemi iránytűk. Merge és deploy nincs.

## 2026-12-28 (Empatikus webshop chat)

- Új kézikönyvszakasz: **Beszélgetés**. Ha a vásárló csak beszélgetni akar, a chat először arra válaszol, amit mondott, nem ajánl terméket, és nem mutat termékkártyát. Termék- vagy rendeléskérésre visszavált.
- AI-kérdésre őszinte AI-válasz. Válsághelyzetben 116-123 / ország szerinti vonal, ha az ország ismert; azonnali veszély: 112. Az ország nem a nyelvből jön.
- Lemondásnál a chat nem mondja, hogy feladott rendelést már nem lehet lemondani; rendelésazonosítót kér, hivatalos ügyintézésre mutat. ÁSZF szöveg változatlan. Merge és deploy nincs.

## 2026-12-27 (Chat ajándékajánlás – saját rendelés tiltás)

- A saját rendelésre utaló szavak (rendelésem, my order, lemond, módosít, számla, cancel, invoice) mindig tiltják a termékajánlást. A puszta „szeretnék / I want / I need / I would like” nem oldja fel a rendelés- vagy fizetéstiltást.
- Az „order a / an / some” vásárlási szándék marad, ezért az „I would like to order a lamp” és a „Szeretnék rendelni egy lámpát” továbbra is ajánlást kap. Merge és deploy nincs.

## 2026-12-27 (Chat ajándékajánlás – rendelés / karácsony szándék)

- A panaszszavak (törött, hibás, sérült, visszatérítés) továbbra is mindig tiltják a termékajánlást. A rendelés és fizetés szavak csak akkor tiltanak, ha a mondatban nincs vásárlási vagy ajándékszándék.
- Az „I would like to order a lamp”, a „Can I order a gift for my wife?” és az „Ajándékot keresek, lehet kártyával fizetni?” újra ajánlást kap. A „Mikor jön meg a karácsonyi rendelésem?” és az „Utánvét helyett fizethetek kártyával?” továbbra sem.
- A „mit vegyek”, a „kellene” és a „mit adjak” ajándék- vagy vásárlási szándék: a „Mit vegyek karácsonyra anyának?” és a „Karácsonyra kellene valami” újra ajándékkérés. Merge és deploy nincs.

## 2026-12-27 (Chat ajándékajánlás – panasz / helyette pontosítás)

- A „helyette / instead” önmagában csak akkor ajánlás, ha az előző vásárlói üzenet ajándékról vagy termékről szólt. Panasz, fizetés, szállítás, ajándékpont és rendelés kérdése nem kap termékkártyát.
- Az ajándékfelismerés nem kezeli ajánlásnak az „ajánlott küldemény”, „ajándékpont” és „karácsonyi rendelés” mondatokat. A „helyette” elírás nem fogja meg a „mellette / felette / helyezte” szavakat.
- Az „ezt kérem” visszautalás a korábban ajánlott terméket tartja meg akkor is, ha a keresés közben alternatívákat hozna. Merge és deploy nincs.

## 2026-12-27 (Chat ajándékajánlás)

- A „Gulumen – Segítség” chat ajándék- és ajánláskérésre valódi, aktív termékeket ajánl, nem a kész „nincs a kínálatunkban” mondatot. Elírás, ékezet nélküli szöveg és a „mit tudsz adni / helyette” folytatás az előző 1–2 vásárlói üzenetet is figyelembe veszi.
- Konkrét, hiányzó termék esetén a válasz őszinte, és megjelölt alternatívákat ad. Szállítás / fizetés / panasz kérdésre továbbra sincs termékajánlás. Az AI kulcs nélküli tartalék válasz is ajánlást és egy rövid kérdést ad (kinek, milyen keret). Merge és deploy nincs.

## 2026-12-27 (Batch 2 – pénz és pont)

- Ajándékpont: a 30 napos lejárat után a maradék levonódik a tárcából (`gift-expire:{grantId}`), tárcaolvasáskor és napi cronnal. Az érvényes grantok érintetlenek.
- Sikertelen sourcing: a levont pont és kupon egyszer visszaáll, a vásárló e-mailt kap. Admin által közben kikapcsolt kupon nem kapcsol vissza.
- Vegyes kosár (készlet + beszerzés) tiltva, HU/EN/DE/RO üzenettel. Egy fizetés nem hagy félkész második rendelést.
- HUF refund: a Stripe `charge.amount` alapján azonos egység, részleges visszatérítés `partial`. Elköltött vásárlási pont teljes refundnál `pointDebt`, későbbi jóváírásból törlesztődik. A felhasznált pont/kupon teljes refundnál továbbra sem jár vissza.
- Checkout pont- és kuponfoglalás, valamint feloldás rendeléscsoportonként egy tranzakcióban; egyszeri promo/welcome is foglalódik.
- Szállítási díj a checkout célországa szerint. Az ingyenes küszöb 25 000 Ft maradt. ÁSZF cím/telefon/adószám érintetlen. Merge és deploy nincs.

## 2026-12-26 (Batch 1 – jogi oldalak és bizalom)

- Visszaküldési oldal: a ruházati sablonszöveg (fehérnemű, higiénia, címke) kikerült; a 14 napos elállási szerkezet megmaradt. HU/EN/DE/RO.
- Főoldal: a nem ellenőrzött Anna K. / Péter M. / Eszter T. ötcsillagos véleményblokk eltávolítva.
- Terméknév: üres fordítási mező esetén a magyar név marad; a szerencsekerék a `nameEn`/`nameDe`/`nameRo` mezőket is átadja. Éles katalógusban a publikus API szerint a fordítások hiányoznak; adatbázisírás nincs.
- Canonical / hreflang / robots / e-mail fallback: `https://www.gulumen.com`. A főoldali metadata hreflang nem dobja el a `?lang=` paramétert, mert a nyelvi linkeket a `HreflangLinks` adja.
- Termékoldal Megosztás: sikerüzenet csak sikeres vágólapmásolás után; hiba esetén külön hibaüzenet.
- ÁSZF cím: a megjelenítés `NEXT_PUBLIC_LEGAL_ADDRESS` env-ből jön; üres értéknél a `[Cím]` placeholder marad. A tulajdonosi cím (`Budakeszi, Rózsa utca 16`) csak env + rebuild után jelenik meg. Railway / production env nincs módosítva. Telefon és adószám placeholder változatlan. Az ingyenes szállítási küszöb 25 000 Ft maradt. Merge és deploy nincs.

## 2026-12-26 (Audit MA-12 / H-10 – Next.js 15.5.31)

- Next.js `14.2.35` → `15.5.31` (Maintenance LTS). `eslint-config-next` ugyanerre a verzióra. React 18, next-auth v4 és `@sentry/nextjs` 8 maradt.
- App Router `params` / `searchParams` Promise-ra állítva a maradék aukciós és admin route-okon. `serverExternalPackages` a Next 15 stabil neve.
- Next 15 lint: belső oldalhivatkozások `Link`, API CSV letöltés és global-error natív `<a>` maradt. CSP nonce hydration figyelmeztetés `suppressHydrationWarning`.
- Next 16 kimaradt: middleware→proxy, `next lint` törlés, Sentry 8 peer csak Next 15-ig. Draft PR az alacsony audit ágra, merge és deploy nélkül.

## 2026-12-26 (Audit 4. rész – alacsony súlyú javítások)

- Open redirect, cron POST auth, chat IP só, TOTP replay, admin RBAC, panasz tulajdon, CSV parser, UI hibakezelés.
- Next.js főverzió nem változott. Redis továbbra sem kötelező. Draft PR, merge és deploy nélkül.

## 2026-12-26 (Audit 3. rész – közepes súlyú javítások)

- Vásárlói JWT: `sessionVersion`, user-ID alapú feloldás, kijelentkezés és jelszó-visszaállítás érvényteleníti a régi tokent.
- Stripe: `async_payment_succeeded` / `async_payment_failed`, refund/dispute a payments webhookon, generic webhook provider-kötés.
- Welcome 10% csak igazolt fiók saját e-mailjére; registration/cat kuponnal nem kombinálható.
- Rate-limit memória takarítás + `getClientIp`; AI napi keret chat/copy mellett is.
- CSV formula-védelem, pdf-parse 2 API, 3D modell Bunny-ra, Node 22, CI `npm ci`.
- Draft PR, merge és deploy nélkül. Éles fizetés nincs bekapcsolva.

## 2026-12-26 (Audit 2. rész – magas súlyú javítások)

- Vegyes kosár: a sikeroldal a következő pending Stripe sessionre visz; kosár csak bizonyítottan fizetett / sourcing_pending rendelésnél ürül.
- Pont és egyszer használatos kupon checkoutkor foglalódik, lemondáskor feloldódik.
- A payments webhook `setOrderPaid` CAS-t használ; lemondott rendelés késői fizetése `needs_manual_review`. Stripe session 45 perc után lejár.
- Aukciós ár nem csökken; licit és zárás `FOR UPDATE` + version CAS.
- Regisztráció e-mail megerősítéshez kötött; Google belépés igazolatlan jelszavas fióknál törli a jelszót.
- Hírlevél double opt-in tokenes; `source=admin` backfill nem küldhető marketing.
- Vision fetch csak saját / Bunny hostra megy. Checkout idempotencia tulajdonoshoz kötött. CoinGate create/status rendelésjogosultságot kér.
- Admin rendelés- és hívásoldal RBAC. Shop SKU aukcióhoz csak official listing. Cron ütemezés GitHub Actionsben. AVIF kikerült a Next image formátumokból. Next 15 upgrade nincs ebben a PR-ben.
- Üres DB migrációs baseline dokumentálva; alkalmazott migrációk érintetlenek. Draft PR, merge és deploy nélkül.

## 2026-12-26 (Audit 1. rész – kritikus fizetés és admin kapuk)

- A Stripe HUF terhelés kétdecimális: a forintösszeg 100-zal szorozva megy a Checkout `unit_amount` mezőbe. Az `amountPaid` egész forintban tárolódik, a visszatérítés-összevetés és a hűség Stripe-összeg ellenőrzése ehhez igazodik. Az aukciós Checkout és a teszt transfer ugyanezt a Stripe-egységet használja.
- A `finalize-rewards` PaymentIntent ága csak a szerveren a fizetéshez kötött rendelést emelheti, összeg- és pénznemegyezéssel. A kliens rendelésazonosítója nem számít.
- Hat admin route a `requireAdminPermission` `ok` mezőjét ellenőrzi. A CSRF és a kanonikus admin API csak a helyes `ADMIN_API_KEY` értéknél hagyja ki a böngészős védelmet.
- Éles környezetben Stripe kulcs nélkül nincs DummyProvider, és a checkout nem jelöl fizetés nélkül fizetettnek rendelést.

## 2026-12-08 (Aukció – separate charges and transfers, teszt)

- A vevő fizetése a platformon marad, vásárláskor nincs eladói átutalás. A rendelésen külön látszik a vevő fizetése és a várakozó eladói kifizetés. Továbbítás csak igazolt kézbesítés után, megerősítéskor vagy a határidő lejártakor, ha nincs vita, visszatérítés vagy visszaterhelés. Egy rendeléshez egy transfer. Tesztmódban a Stripe-egyenleg és a bankszámla külön van jelezve. Éles kulccsal pénz nem mozog.

## 2026-12-08 (Aukció – átvétel megerősítő ablak)

- A „Megkaptam, rendben van” először csak ablakot nyit. A rendelés és a kifizetés a „Megerősítem, az áru rendben van” gomb után indul. Az X és a Mégse csak bezár. „Kifizetve” csak szolgáltatói visszaigazolás után jelenne meg; a próba azt írja, hogy a kifizetés elindult.

## 2026-12-08 (Aukció – átvétel, értékelés, eladói kifizetés)

- A kézbesítési e-mail a „Saját vásárlásaim” alatti konkrét rendelés adatlapjára visz. Kijelentkezve a belépés után ugyanoda tér vissza. A link megnyitása nem igazol átvételt. Az adatlapon látszik a termék, az eladó, az üzenet gomb, az ár, a fizetés, a szállítás és a „Kézbesítve, átvételi megerősítésre vár” állapot a határidővel. A rendelésen: „Megkaptam, rendben van” és „Problémát jelentek”. A jóváhagyás szimulált eladói kifizetést indít, ha a rendelés fizetett és nincs nyitott vita. Probléma vagy vita megállítja. Válasz nélkül csak a beállított határidő után zárul automatikusan, igazolt kézbesítés nélkül nem. Értékelés egyszer, csillag és opcionális szöveg, a kifizetést nem blokkolja. Valódi Stripe-utalás nincs bekötve.

## 2026-12-08 (Fejléc – pénznemgomb)

- A „Ft HU” pénznemválasztó gomb és a lenyíló menü kikerült a webshop és az aukció fejlécéből, mobilon és asztalon. A nyelvválasztó marad. Az automatikus országfelismerés és az ármegjelenítés a háttérben tovább működik.

## 2026-12-08 (Aukció – visszaszámláló formátum)

- A termék neve melletti lila óra 24 órától napot, 1–24 óra között órát és percet, 1 óra alatt percet és másodpercet, 1 perc alatt csak másodpercet mutat. Lejáratkor „Lejárt”. A szöveg a felület nyelvét követi. A +1 perces hosszabbítás szabálya változatlan.

## 2026-12-08 (Pénznem és nyelv – IP-ország az első belépéskor)

- Az automatikus mód a CDN országjelzéséből becsüli az országot, vendégnél is. Ha ilyen fejléc nincs, a szerver csak az országkódot kéri le, a nyers IP-t nem tárolja. Magyarország: magyar és Ft, Románia: román és lej, Németország és Ausztria: német és euró. A felismert ország „Románia (automatikus)” formában látszik. A kézi nyelv, ország és pénznem megmarad. Ismeretlen országnál a böngésző nyelve és a meglévő pénznem-alapértelmezés érvényes. A licit és a fizetés pénzneme nem változik.

## 2026-12-08 (CI – eladónév és kártyaár teszt)

- A kártyaár teszt a helyi pénznem sorát nézi. Az eladónév ellenőrzés elfogadja a profilkép mezőt a megszólítási név mellett, e-mailt továbbra sem.

## 2026-12-08 (Pénznem – ország, nem nyelv)

- Az automatikus pénznem a látogató országát követi, a felület nyelvétől függetlenül: Magyarország Ft, Románia lej, eurózóna euró. Sorrend: kézi pénznem, profilban vagy a fejléc országválasztójában megadott ország, geo ország, egyértelmű böngészőrégió, majd Ft. A nyelvváltás nem írja felül a kézi választást. A kártyán és a részleteken a helyi összeg van elöl. Aukción az eredeti összeg és pénznem megmarad, az átváltás ≈ jelöléssel tájékoztató. A licit, a robotplafon és a fizetés pénzneme nem változik. Megbízható árfolyam nélkül az eredeti összeg látszik.

## 2026-12-08 (Aukció – utolsó perces hosszabbítás és visszaszámláló)

- A termék neve mellett másodpercenként frissülő óra; mobilon a név alá törik. Az utolsó 60 másodpercben érvényes licit pontosan 60 másodpercet ad a lejárathoz, a robottal együtt csak egyszer. A cím melletti óra és a „Lejár” ugyanazt az élő időt mutatja. „Új licit: +1 perc”.

## 2026-12-08 (Aukció – eladói profil fejléc)

- A nyilvános eladói profil (`/auction/seller/…`) lila fejlécet, monogramot vagy profilképet, ikonos statisztikát és szélesebb hirdetésrácsot kap. A megszólítási név szabálya és a kártyák licit- és kedvencgombjai változatlanok.

## 2026-12-08 (Aukció – nyilvános eladónév a megszólítási névből)

- A hirdetéskártya, a hirdetésoldal és az eladói profil a profil „Megszólítási név” mezőjét mutatja. Üres vagy csak szóköz esetén marad az automatikus eladónév. A profilazonosító nem változik, a hirdetéseket nem kell újra feladni. E-mail nem jelenik meg tartalék névként.

## 2026-12-08 (Akciók most – 24 órás automatikus felugrás)

- Az „Akciók most” ablak ugyanabban a böngészőben legfeljebb egyszer ugrik fel 24 órán belül, az első megjelenéstől. Frissítés, aloldal, új lap, újranyitás és nyelvváltás nem hozza vissza. Lejárat után csak aktív akciónál jelenik meg újra.

## 2026-12-06 (01-es ellenőrzési pont)

- Állapotjelentés: `docs/CHECKPOINT_01_2026_12_06.md`; éles `9a9bae1`; utolsó feladat #193.
- Ma merge: aukció licit/proxy (#191), CoinGate láthatóság (#192), főoldal dedup (#193), és #180–#190 sorozat.

## 2026-12-05 (Központi szállítás – ingyenes küszöb + futár előkészítés)

- 25 000 Ft webshop ingyenes szállítás megőrizve; admin ország/futár küszöb; outlet/auction külön szabály.
- Futár interfész: FOXPOST, Packeta, GLS, MPL, **DPD** (szimulált BÉTA); aukció eladói ingyenes szállítás checkbox.

## 2026-12-05 (GULUMEN AI – tulajdonosi tanulás + végleges ellenőrzés)

- `GULUMEN_AI_OWNED_LEARNING_LIVE` – katalógus → tudásbázis és cron `/api/cron/gulumen-ai-learning`, felhasználói adatoktól elkülönítve.
- Admin consent oldal bővítve (tudásnövekedés, mentés, azonnali user-gyűjtés pause); `POST /api/admin/maintenance/cleanup-test-users`.
- Javítások: Frankfurter `api.frankfurter.app`, heartbeat dupla tick, HeroCat GIF 404, Prisma raw táblaméret.

## 2026-12-05 (AI-tanítási hozzájárulás)

- Egységes modal shop/outlet/auction, profil menü, admin statisztika, audit napló; `GULUMEN_AI_TRAINING_COLLECTION_LIVE` kapcsoló.

## 2026-12-05 (AI szuverén export + központi tanulási képtár)

- `GulumenAiLearningImage` dedupe archiválás; GDPR törlés API; gyors és darabolt teljes export (offline JSONL + képek).
- Mentés orchestrator: napi inkrementális + vasárnapi teljes, SHA + gunzip restore teszt, admin email hiba esetén.

## 2026-12-05 (AI tárhely figyelés + mentés)

- Admin AI tárhely: valós DB méret, növekedés, quota riasztások, verziózott backup cron.

## 2026-12-05 (AI tanítási központ + RAG)

- Dokumentum feltöltés, RAG chunk index, katalógus szinkron, benchmark, metrics, owner-chat, export.

## 2026-12-05 (egységes tanuló asszisztens)

- Központi asszisztens: chat + aukció vision ugyanazon `assistant.ts` rétegen; DB tudásbázis + moderált tanulás.
- Admin **AI tanítása**: `/admin/dashboard/gulumen-ai/training`.

## 2026-12-05 (központi GULUMEN AI + galéria)

- `src/lib/gulumen-ai` – shop/aukció/fordítás egy OPENAI kulccson; vision cache, napló, napi limit.
- Aukció részletező: `ProductImageGallery`; `buildProductGallery` – `images[]` sorrend elsőbbsége.
- Admin: `/admin/dashboard/gulumen-ai`.

## 2026-12-05 (aukció mobil fejléc + tartalom offset)

- Közös `AuctionMainShell` / `AuctionChannelChrome` – `/auction` és `/profil/aukcio` ugyanazt a fejléc/altáb távolságot kapja.
- Dinamikus `--site-header-height` és `--auction-tab-bar-height`; BÉTA + mobil kereső görgetéskor összecsuk; átlátszatlan fejléc.

## 2026-12-05 (aukció AI termékfelismerés + Vinted mezők)

- Multimodális képelemzés (`/api/me/auction/vision/analyze`): kitölti a cím/leírást és attribútumokat; piszkozat cache + `touched` mezők.
- DB kategória-fa, márkák, `colors[]` / `materials[]` / `categoryNodeId`; kereső szűrők (márka, méret, szín).
- Admin: AI vision audit statisztika a BÉTA kezelés oldalon.

## 2026-12-05 (Auction témaváltás + alsó nav kontraszt)

- Közös `ThemePreferenceMenu`: világos / sötét / automatikus (shop + auction fejléc és mobil menü).
- Aukció alsó tab átlátszatlan háttér világos és sötét módban.

## 2026-12-05 (aukciós képfeltöltés gyorsítás + sorrend)

- Kliens WebP tömörítés (1920 px), 3 párhuzamos feltöltés, XHR progress, újrapróbálás, vízszintes DnD sáv, borítókép = első.
- Szerver: clientOptimized WebP → Sharp bypass; upload `maxDuration` 120s.

## 2026-12-05 (webshop kompakt kategóriaválasztó)

- Eltávolítva a „Rendelésre készülő” csatorna-nav; alapértelmezett lista: összes megvásárolható termék.
- Lenyitható kategóriaválasztó Lucide ikonokkal; `/shop/3d-printing` → `/shop` redirect.

## 2026-12-05 (mobil FAB + béta hibajelentés feltöltés)

- Webshop mobil: összecsukott ~52px AI chat FAB; asztali hosszú CTA megmarad.
- Aukció mobil: lila kör hibajelentés FAB az alsó tab fölött; opaque modál, háttér lock, fájlfeltöltés + admin kép előnézet.
- Policy: `.cursor/rules/gulumen-development-policy.mdc` mobil lebegő gombok szakasz.

## 2026-12-05 (kedvencek szinkron + nyilvános aukció béta, `48eabb2`)

- Kedvencek: `ProductLike` CASCADE, wishlist API szűrés, elérhető számláló, webshop/aukció fül, szerencsekerék szűrés.
- Aukció: `AUCTION_PUBLIC_BETA` – nyilvános piactér, béta UX, szimulált fizetés, admin BÉTA kezelés.
- Railway éles: `AUCTION_PUBLIC_BETA=true`.

## 2026-12-05 (CoinGate kripto integráció)

- PR #160/#161 merge: CoinGate backend, admin `/admin/dashboard/kripto`, shop checkout **crypto** ág (`paymentMethod: crypto`).
- Vásárlói UI: `CryptoCheckoutSection`, `/fizetes/kripto`; feature flag: `CRYPTO_CHECKOUT_PREVIEW`, `CRYPTO_PAYMENTS_LIVE`, `CRYPTO_DEMO_MODE`.
- USDT opcionális: `COINGATE_ENABLE_USDT`; Ledger prep: `CryptoPayoutDestination` + admin API (cím only).
- Dokumentáció: `docs/CRYPTO_PAYMENT_STATUS.md`; policy: `.cursor/rules/gulumen-development-policy.mdc`.

## 2026-12-05 (éles fokozatos deploy)

- **main @ d8093ed:** shop/auction channel, feature flags (`AUCTION_PUBLIC_ENABLED` prod default off), prémium UI, migrációk additive.
- Railway: Postgres backup indítva deploy előtt; env: `AUCTION_PUBLIC_ENABLED=false`.

## 2026-12-05 (felületváltó)

- **Kötelező WEBSHOP/AUKCIÓ váltó:** `GulumenChannelSwitcher`, dokumentáció `docs/CHANNEL_SWITCHER_REQUIREMENTS.md`, policy + `MASTER_REQUIREMENTS.md` frissítve.
- **E2E:** `e2e/auction-shop-channels.spec.ts` (4 teszt: váltó, `/shop`↔`/auction` navigáció).
- **Képernyők:** `scripts/capture-ui-screenshots.mjs` – 320–1920 px, világos/sötét minták.

## 2026-12-05 (folytatás)

- **CI:** checkout wiring teszt szinkron (`checkoutErrorI18nKey`, `hasBlockingCouponExtra`).
- **2. szakasz:** `/shop`, `/shop/3d-printing`, `/shop/outlet`, `/auction/*`, `ShopChannelNav`, `AuctionChannelNav`, redirectek, `inventory-channel-lock`.
- **3–7. szakasz (MVP):** Prisma aukció + `ShopProductVariant`, licit motor + API, `AuctionOrder`, marketplace fee lib, aukció checkout stub.

## 2026-12-05

- **10/10:** Végső audit dokumentumcsomag: `FINAL_AUDIT.md`, `TEST_RESULTS.md`, `SECURITY_REPORT.md`, `LEGAL_CHECKLIST.md`, `DEPLOYMENT_GUIDE.md`, `USER_GUIDE.md`, `ADMIN_GUIDE.md`, `FEATURE_STATUS.md`, `PROJECT_PROGRESS.md`.
- **1/10:** `.cursor/rules/gulumen-development-policy.mdc`, `AGENTS.md`, `MASTER_REQUIREMENTS.md`, `DEVELOPMENT_ROADMAP.md`.

## Korábbi (shop – main)

- Lásd git history és `docs/TELJES_RENDSZER_AUDIT.md`, `VÁLTOZÁSOK_ÖSSZEFOGLALÓ.md`.

## Nem történt ebben az ágban

- Aukció Prisma / API / UI implementáció
- `/shop` / `/auction` route-ok
- Proxy bidding motor