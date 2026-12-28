# Projekt előrehaladás

**Aktuális szakasz:** Nyilvános AUCTION béta + automatikus éles telepítés

**Éles deploy policy:** kész, tesztelt funkciók folyamatosan `main` → Railway (`gulumen-webshop`) – állandó tulajdonosi engedély.

**Éles feature flag (cél):** `AUCTION_PUBLIC_BETA=true` – nyilvános piactér, szimulált aukciós fizetés. Shop Stripe + `CRYPTO_PAYMENTS_LIVE=false` változatlan.

**03-as ellenőrzési pont (2026-12-06, Europe/Budapest):** utolsó feldolgozott feladat **#200 aukció tartós képtárolás**; éles commit **`a680a13`** (`https://www.gulumen.com/api/build-info`, `bunnyStorageConfigured` mező). Részletes jelentés: `docs/CHECKPOINT_03_2026_12_06.md`. Előző éles referencia (02-es ciklus): **#198**, **`a26c93a`**. Következő jelentés: ~10–15 új feladat múlva.

**Utolsó éles SHA:** `a680a13713e30a969780a459429dbcb63e1ac6e0` (Railway `gulumen-webshop`, `main` – megegyezik a build-infóval)

**Dátum:** 2026-12-28

**2026-12-28:** Empatikus webshop chat: „Elegem van, nem találok semmit…” együttérző ajánlás; ajándék + szállítás kártyákkal; további panaszmondatok zárolva; név nélküli anyagkérdés nem hiánycikk. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: ajánláskor a szerver írja a bevezetőt; további rendelésállapot-kérdések zárolva; panasz e-mailes fotó/azonosító. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: „Hol tart a rendelésem?” zárolt szerverválasz; ajánláskor a folyó szöveges kitalált név sem marad. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: egy terméknév-ellenőrző; saját rendelésnél a chat nem ígér utánanézést; panasz előbb a bajt kérdezi. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: birtokos érkezéskérdés („lámpám”) azonosítót kér; feladott rendelés lemondását a szerver nem tagadja; panasz nem ígér azonnali cserét. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: a válasz csak a kártyák pontos neveit írhatja; saját rendelés állapotánál azonosítót kér, kitalált érkezési nap nélkül. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: három angol beszélgetős mondat és a név nélküli anyagkérdés nem kap termékkártyát. Ág: `grok/empatikus-cseveges`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat maradék: angol saját rendelés („my lamp order”, „I ordered”) termékkártya nélkül; ismeretlen országnál válságválasz helyi segélyhívóval és országkérdéssel; beszélgetési tartalék nem visszhangozza a vásárlót. Ág: `grok/empatikus-cseveges`. Szülő: `cursor/chat-gift-recommendations-8fe9` @ `07eb185`. Merge és deploy nincs.

**2026-12-28:** Empatikus webshop chat: beszélgetésmód termékkártya nélkül, AI-azonosság, válságsegély ország szerint, lemondási tájékoztatás. Ág: `grok/empatikus-cseveges`. Szülő: `cursor/chat-gift-recommendations-8fe9` @ `07eb185`. Merge és deploy nincs.

**2026-12-27:** Chat ajándékajánlás: a saját rendelés / számla / lemondás mindig tilt; a „szeretnék / I want / I need” önmagában nem oldja fel a tiltást; az „order a” vásárlási szándék marad. Ág: `cursor/chat-gift-recommendations-8fe9`. Merge és deploy nincs.

**2026-12-27:** Chat ajándékajánlás: a rendelés/fizetés csak vásárlási szándék nélkül tilt; a panasz mindig tilt; a karácsonyi „mit vegyek / kellene / mit adjak” újra ajándékkérés. Ág: `cursor/chat-gift-recommendations-8fe9`. Merge és deploy nincs.

**2026-12-27:** Chat ajándékajánlás pontosítás: panasz/fizetés/szállítás/pont/rendelés nem kap ajánlást; a puszta „helyette” csak előző ajándék- vagy terméküzenet után ajánl; az „ezt kérem” a korábbi terméket tartja meg. Ág: `cursor/chat-gift-recommendations-8fe9`. Merge és deploy nincs.

**2026-12-27:** Chat ajándékajánlás: a segítség-chat nem zárja le azonnal a kész elutasító mondattal az ajándék- és ajánláskérést; valódi katalógustermékeket ajánl, a folytató kérdést az előző üzenetekkel együtt értelmezi. Ág: `cursor/chat-gift-recommendations-8fe9`. Merge és deploy nincs.

**2026-12-27:** Batch 2 (pénz és pont): ajándékpont-lejárat levonás, sikertelen sourcing pont/kupon vissza + e-mail, vegyes kosár tiltás, HUF refund egység charge.amount alapján + partial státusz + pontadósság, checkout hold egy tranzakcióban, szállítási díj a célország szerint. Ingyenes küszöb 25 000 Ft. Ág: `cursor/batch2-money-points-b0ad`. Merge és deploy nincs.

**2026-12-26:** Batch 1 (jogi oldalak és bizalom): visszaküldési szöveg 3D termékekhez, főoldali nem ellenőrzött vélemények elrejtése, terméknév-fordítás megjelenítési út, canonical/hreflang `https://www.gulumen.com`, megosztás vágólap hibaüzenet. ÁSZF cím: `NEXT_PUBLIC_LEGAL_ADDRESS` (példa `.env.example`); Railway nincs állítva. Ág: `cursor/batch1-legal-trust-5594`. Merge és deploy nincs.

**2026-12-26:** Audit 1. rész (kritikus): HUF Stripe összeg, finalize-rewards PI kötés, admin jogosultsági kapuk + CSRF kulcs, éles DummyProvider tiltás. Draft PR, merge és deploy nélkül. Magas / közepes / alacsony találatok érintetlenek.

**2026-12-26:** Audit 2. rész (magas): checkout foglalás, webhook CAS, aukciós ár/zár, e-mail verify, marketing token, SSRF, RBAC, cron workflow. Draft PR a kritikus ágra épül. Merge és deploy nincs. Közepes / alacsony tételek érintetlenek, kivéve ahol a magas javítás ugyanazt a hibát fedi.

**2026-12-26:** Audit 3. rész (közepes): sessionVersion + jelszó-visszaállítás, delayed Stripe események, provider-kötés, rate-limit takarítás, CSV/PDF/UI javítások. Draft PR a magas ágra épül. Merge és deploy nincs. Alacsony tételek érintetlenek, kivéve ahol a közepes javítás ugyanazt a hibát fedi.

**2026-12-26:** Audit 4. rész (alacsony): AL-01–AL-40 a közepes ágra épül. Átfedések (AL-08/11/16/20/23) nem készültek újra. Next 15 upgrade nincs. Merge és deploy nincs.

**2026-12-26:** Audit MA-12 / H-10: Next.js 14.2.35 → 15.5.31 az alacsony ágra épül. React 18, next-auth v4, Sentry 8 változatlan. Next 16 nincs. Draft PR, merge és deploy nincs.

**2026-12-08:** Az első belépés a CDN országjelzéséből állítja a nyelvet és a megjelenítési pénznemet (HU magyar+Ft, RO román+lej, DE/AT német+euró). A felismert ország automatikusként látszik. A kézi nyelv, ország és pénznem megmarad. A licit és a fizetés pénzneme változatlan. Nyers IP nem tárolódik.

**2026-12-08:** Aukció Stripe Connect separate charge előkészítve, csak tesztmódban. Vásárláskor nincs eladói transfer. Továbbítás kézbesítés után, egy rendeléshez egyszer. `sk_live_` nem indít pénzmozgást. A webshop fizetése változatlan.

## Szakaszok

| # | Szakasz | Állapot |
|---|---------|---------|
| 1 | Audit + docs + policy | **COMPLETE** |
| 2 | Shop/Auction útvonalak, channel nav, redirects | **COMPLETE** |
| 3 | Shop méret-SKU modell + profit lib | **PARTIAL** (Prisma `ShopProductVariant`, admin UI / CSV **TODO**) |
| 4 | Auction piactér UI | **PARTIAL** (browse, create, detail; my-bids/listings stub) |
| 5 | Licit motor | **PARTIAL** (engine + unit; self-bid + gyorsgombok kód kész; éles 2-fiókos QA **nyitott**) |
| 6 | Account / eladói profil | **PARTIAL** (`SellerProfile` on create listing) |
| 7 | Marketplace fizetés | **PARTIAL** (`AuctionOrder`, fee %, `/api/auction/checkout` stub) |
| 8 | Admin center bővítés | **PARTIAL** (shop akció + riport #195–#197 main-en; **éles admin QA nyitott**) |
| 9 | AI / automatizálás | **PARTIAL** (vision API main-en; szerver draft #179 nyitott) |
| 10 | Végséges audit | **TODO** |

## Merge-ek a 02-es (#198) óta

| PR | Téma |
|----|------|
| #200 | Aukció Bunny tárolás, legacy `/uploads` → CDN |

## Nyitó blokker (03-as)

- **Bunny Storage env élesen hiányzik** (`bunnyStorageConfigured: false`) – aukciós feltöltés #200 után is.

## CI (agent VM)

- `test:ci`: admin sale + auction proxy/draft libek zöld (03-as futás)

## Következő prioritások (lásd checkpoint 03)

1. Bunny env + próbafeltöltés  
2. Aukció borítók újra feltöltése (2 fájl / 3 hirdetés)  
3. Admin + két tesztfiók éles QA  

**Éles deploy / live fizetés / valódi licit:** tulajdonosi engedély. 03-as futás: **csak dokumentáció**.