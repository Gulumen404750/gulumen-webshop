# Projekt előrehaladás

**Aktuális szakasz:** Nyilvános AUCTION béta + automatikus éles telepítés

**Éles deploy policy:** kész, tesztelt funkciók folyamatosan `main` → Railway (`gulumen-webshop`) – állandó tulajdonosi engedély.

**Éles feature flag (cél):** `AUCTION_PUBLIC_BETA=true` – nyilvános piactér, szimulált aukciós fizetés. Shop Stripe + `CRYPTO_PAYMENTS_LIVE=false` változatlan.

**02-es ellenőrzési pont (2026-12-06, Europe/Budapest):** utolsó feldolgozott feladat **#198 egységes webshop 360°**; éles commit **`a26c93a`** (`https://www.gulumen.com/api/build-info`). Részletes jelentés: `docs/CHECKPOINT_02_2026_12_06.md`. Előző: `docs/CHECKPOINT_01_2026_12_06.md` (**#193**, **`9a9bae1`**). Következő jelentés: ~10–15 új feladat múlva.

**Utolsó éles SHA:** `a26c93a7fbd48688e00f1739e439f3563f48bc20` (Railway `gulumen-webshop`, `main` – megegyezik a build-infóval)

**Dátum:** 2026-12-06

## Szakaszok

| # | Szakasz | Állapot |
|---|---------|---------|
| 1 | Audit + docs + policy | **COMPLETE** |
| 2 | Shop/Auction útvonalak, channel nav, redirects | **COMPLETE** |
| 3 | Shop méret-SKU modell + profit lib | **PARTIAL** (Prisma `ShopProductVariant`, admin UI / CSV **TODO**) |
| 4 | Auction piactér UI | **PARTIAL** (browse, create, detail; my-bids/listings stub) |
| 5 | Licit motor | **PARTIAL** (engine + 12 unit; DB tranzakció; anti-sniping) |
| 6 | Account / eladói profil | **PARTIAL** (`SellerProfile` on create listing) |
| 7 | Marketplace fizetés | **PARTIAL** (`AuctionOrder`, fee %, `/api/auction/checkout` stub) |
| 8 | Admin center bővítés | **PARTIAL** (shop akció + riport #195–#197; variant CRUD **TODO**) |
| 9 | AI / automatizálás | **TODO** (vision #182 éles; #179 draft/editor nyitott) |
| 10 | Végséges audit | **TODO** újra futtatás implementáció után |

## Mai webshop merge-ek (9a9bae1 után)

| PR | Téma |
|----|------|
| #194 | Shop Akciós termékek + popup |
| #195–#196 | Admin termék akció (Budapest) + build hotfix |
| #197 | Admin Akciók eredményei riport |
| #198 | 360° egységes + álló kártya + katalógus audit |

## CI (agent VM)

- `typecheck`: futtatandó merge előtt
- `test:ci`: zöld a legutóbbi PR-eken; egyes E2E flaky (fizetés)

## Következő automatikus lépések (üzleti prioritás – lásd checkpoint 02)

1. `/uploads` / perzisztens média  
2. PR #179 merge döntés  
3. Admin + 360° éles QA tulajdonosi sessionnel  

**Éles deploy / live fizetés:** tulajdonosi engedély kötelező. Checkpoint 02 futás: **nincs** új deploy.