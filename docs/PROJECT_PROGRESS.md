# Projekt előrehaladás

**Aktuális szakasz:** CoinGate kriptofizetés integráció (2026-12-05) – ág `cursor/coingate-crypto-complete-956c`

**Kripto éles:** alapból UI rejtett + live off; tulajdonosi előnézet env: `CRYPTO_CHECKOUT_PREVIEW=true`.

**Előző éles:** fokozatos deploy – `main` Railway `gulumen-webshop`

**Éles feature flag:** `AUCTION_PUBLIC_ENABLED=false` (auction „Hamarosan”), shop + váltó él.

**Aktuális szakasz (fejlesztés):** 5–7 folyamatban (aukció MVP + értesítések + Connect)  
**Dátum:** 2026-12-05  
**Ág:** `cursor/shop-auction-routes-956c`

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