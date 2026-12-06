# Projekt előrehaladás

**Aktuális szakasz:** Nyilvános AUCTION béta + automatikus éles telepítés

**Éles deploy policy:** kész, tesztelt funkciók folyamatosan `main` → Railway (`gulumen-webshop`) – állandó tulajdonosi engedély.

**Éles feature flag (cél):** `AUCTION_PUBLIC_BETA=true` – nyilvános piactér, szimulált aukciós fizetés. Shop Stripe + `CRYPTO_PAYMENTS_LIVE=false` változatlan.

**01-es ellenőrzési pont (2026-12-06, Europe/Budapest):** utolsó feldolgozott feladat **#193 aukció főoldal dedup**; éles commit **`9a9bae1`** (`https://www.gulumen.com/api/build-info`). Részletes jelentés: `docs/CHECKPOINT_01_2026_12_06.md`. Következő jelentés: ~10–15 új feladat után, onnan folytatni.

**Utolsó éles SHA:** `9a9bae1f0c93b6332cd51cee2bf5c43c8d1d50f8` (Railway `gulumen-webshop`, `main`)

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
| 8 | Admin center bővítés | **TODO** |
| 9 | AI / automatizálás | **TODO** (meglévő chat megmaradt) |
| 10 | Végséges audit | **TODO** újra futtatás implementáció után |

## CI (agent VM)

- `typecheck`: futtatandó merge előtt
- `test:ci`: **910** teszt zöld (2026-12-05)

## Következő automatikus lépések

1. Admin: shop variant CRUD + marketplace fee Setting UI  
2. `my-bids` / `my-listings` API + oldalak  
3. Stripe Connect **csak** staging terv – éles tiltva  
4. `docs/FINAL_AUDIT.md` frissítés

**Éles deploy / live fizetés:** tulajdonosi engedély kötelező.