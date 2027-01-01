# Projekt előrehaladás

**Aktuális szakasz:** Nyilvános AUCTION béta + automatikus éles telepítés

**Éles deploy policy:** kész, tesztelt funkciók folyamatosan `main` → Railway (`gulumen-webshop`) – állandó tulajdonosi engedély.

**Éles feature flag (cél):** `AUCTION_PUBLIC_BETA=true` – nyilvános piactér, szimulált aukciós fizetés. Shop Stripe + `CRYPTO_PAYMENTS_LIVE=false` változatlan.

**04-es ellenőrzési pont (2026-12-06, Europe/Budapest):** utolsó feldolgozott feladat **#203 termékkártya borító / 360° csak PDP**; éles commit **`af4ebc0`** (`https://www.gulumen.com/api/build-info`, `bunnyStorageConfigured` mező). Részletes jelentés: `docs/CHECKPOINT_04_2026_12_06.md`. Előző éles referencia (03-as ciklus): **#200**, **`a680a13`**.

**Utolsó éles SHA:** `af4ebc0fa629de89e419698cba33cd408fc6369b` (Railway `gulumen-webshop`, `main` – megegyezik a build-infóval)

**Dátum:** 2026-12-27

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
| 5 | Licit motor | **PARTIAL** (#202 HU + session fix main-en; **éles 2-fiókos QA nyitott**) |
| 6 | Account / eladói profil | **PARTIAL** (`SellerProfile` on create listing) |
| 7 | Marketplace fizetés | **PARTIAL** (`AuctionOrder`, fee %, `/api/auction/checkout` stub) |
| 8 | Admin center bővítés | **PARTIAL** (shop akció + riport #195–#197 main-en; **éles admin QA nyitott**) |
| 9 | AI / automatizálás | **PARTIAL** (vision API main-en; szerver draft #179 nyitott) |
| 10 | Végséges audit | **TODO** |

## Merge-ek a 03-as (#200 / `a680a13`) óta

| PR | Téma |
|----|------|
| #202 | Aukció licit HU üzenetek, `resolveSessionUserId` userId, `bid_failed` UI |
| #203 | Webshop: statikus 3:4 borító listákon, 360°/GLB csak termékoldalon |

## Nyitó blokker (04-es)

- **`BUNNY_STORAGE_API_KEY` hiányzik** éles Railway-en → `bunnyStorageConfigured: false` – aukciós feltöltés + próbafotó **nem** zárható le.
- **3 nyilvános aukció borító** CDN-en **404** – eredeti kép **újra feltöltendő**.

## Kész élesen (04-es ellenőrizve)

- **Shop termékkártyák** (#203): listák/főoldal/kereső – statikus borító; PDP 360° (pl. `geometrikusvaza`).

## CI (agent VM)

- 04-es futás: csak dokumentáció; előző PR-ek CI (#202, #203) zöld.

## Következő prioritások (lásd checkpoint 04)

1. Bunny API kulcs + `bunnyStorageConfigured` + próbafeltöltés  
2. Aukció borítók pótlása (3 hirdetés)  
3. Két tesztfiók – licit QA (#202)  

**Éles deploy / live fizetés / valódi licit:** tulajdonosi engedély. **04-es futás: csak dokumentáció.**