# Projekt előrehaladás

**Aktuális szakasz:** Nyilvános AUCTION béta + automatikus éles telepítés

**Éles deploy policy:** kész, tesztelt funkciók folyamatosan `main` → Railway (`gulumen-webshop`) – állandó tulajdonosi engedély.

**Éles feature flag (cél):** `AUCTION_PUBLIC_BETA=true` – nyilvános piactér, szimulált aukciós fizetés. Shop Stripe + `CRYPTO_PAYMENTS_LIVE=false` változatlan.

**04-es ellenőrzési pont (2026-12-06, Europe/Budapest):** utolsó feldolgozott feladat **#203 termékkártya borító / 360° csak PDP**; éles commit **`af4ebc0`** (`https://www.gulumen.com/api/build-info`, `bunnyStorageConfigured` mező). Részletes jelentés: `docs/CHECKPOINT_04_2026_12_06.md`. Előző éles referencia (03-as ciklus): **#200**, **`a680a13`**.

**Utolsó éles SHA:** `af4ebc0fa629de89e419698cba33cd408fc6369b` (Railway `gulumen-webshop`, `main` – megegyezik a build-infóval)

**Dátum:** 2026-12-08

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