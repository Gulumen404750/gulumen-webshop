# Gulumen – master teljesítési ellenőrzőlista

Utolsó frissítés: **2026-12-05**  
Státuszok: **COMPLETE** | **PARTIAL** | **MISSING** | **BROKEN** | **UNVERIFIED** | **BLOCKED**

**Éles állapot (www.gulumen.com):** `main` @ **`3fb7a55`** push (2026-12-05) – Railway auto-deploy várható.  
- https://www.gulumen.com/shop – shop + váltó (**200**)  
- https://www.gulumen.com/auction – **„Hamarosan indul”** (`AUCTION_PUBLIC_ENABLED=false`)  
- Képernyők: `/opt/cursor/artifacts/prod-shop-1440.png`, `prod-auction-390.png`, stb.

**DB igazolás:** Aukció/shop üzleti adatok **PostgreSQL + Prisma**-n keresztül (`isDbConfigured()`, `prisma.*`). Üres katalógus ≠ mock UI: `fetchAuctionListingCards` DB-ből olvas; nincs DB → `[]`. Demo seed **csak** `ALLOW_AUCTION_DEMO_SEED=1` + non-production.

---

## Eredeti fejlesztési utasítások (10 szakasz + 11. folyamatos teljesítés)

### 1. Projektátvilágítás és dokumentáció

| Mező | Érték |
|------|--------|
| **Státusz** | **COMPLETE** (shop); **PARTIAL** (auction audit frissítés folyamatos) |
| **Fájlok** | `docs/PROJECT_AUDIT.md`, `FEATURE_STATUS.md`, `MASTER_REQUIREMENTS.md`, `AGENTS.md`, `.cursor/rules/gulumen-development-policy.mdc` |
| **Tesztek** | Nincs automatizált „doc teszt”; CI lint/typecheck |
| **Hátralék** | `FINAL_AUDIT.md` részben elavult (aukció már kódban); egyesített checklist (ez a fájl) |

### 2. SHOP / AUCTION elkülönítés (útvonalak, kosár, nav)

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** → élesre telepíthető részek **COMPLETE** (váltó, fejléc, `/shop`) |
| **Fájlok** | `src/lib/sales-channel.ts`, `ChannelHeader.tsx`, `Header.tsx`, `AuctionHeader.tsx`, `ShopOnlyCartBanner.tsx`, `inventory-channel-lock.ts` |
| **API** | Shop: meglévő; auction külön `api/auction/*`, `api/me/auction/*` |
| **Tesztek** | `inventory-channel-lock.test.ts`, `e2e/auction-shop-channels.spec.ts` |
| **DB** | `InventoryChannelLock` + tranzakció (`inventory-channel-lock-db.ts`, migráció `20261205190000`) |
| **Hátralék** | Shop oldali lock regisztráció checkoutnál; `/account` alias; teljes ShopFooter elkülönítés |

### 3. Aukció adatmodell és migráció

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **Fájlok** | `prisma/schema.prisma`, `prisma/migrations/20261205120000_*`, `20261205140000_*`, `20261205160000_*`, `20261205180000_auction_notifications` |
| **Tesztek** | Prisma generate CI-ben; migráció **élesen** `scripts/start.js` → `migrate deploy` |
| **DB** | Modell **valódi**; éles alkalmazás tulajdonosi deploy után |
| **Hátralék** | Migráció staging/éles verify + backup; **BLOCKED** ha backup sikertelen |
| **BLOCKED** | Adatvesztés nélküli rollback terv tulajdonosi jóváhagyással ellenőrizve |

### 4. Aukció MVP backend

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **Fájlok** | `auction-service.ts`, `auction-bidding-engine.ts`, `api/auction/listings`, `bids`, `proxy`, `cron/close-auctions` |
| **Tesztek** | `auction-bidding-engine*.test.ts`, `auction-bidding-concurrency.test.ts` |
| **DB** | Igen – `AuctionListing`, `AuctionBid`, tranzakciók |
| **Hátralék** | Outbox/webhook mint shop; rate limit licit; shop channel lock checkout |

### 5. Aukció MVP UI

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **Fájlok** | `AuctionHomePage.tsx`, `AuctionListingCard.tsx`, `auction/[id]`, `CreateAuctionWizard.tsx`, `AuctionImageUploader.tsx` |
| **Tesztek** | Playwright channel spec; **UNVERIFIED** teljes licit E2E DB-vel |
| **DB** | Főoldal/katalógus DB-ből; **élesben** `AUCTION_PUBLIC_ENABLED=false` → Coming Soon |
| **Hátralék** | Valós E2E licit flow; kategória szűrés DB mezőre |

### 6. Automatikus licitáló (robot)

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **Fájlok** | `auction-bidding-engine.ts`, `AuctionAutoBid`, `api/.../proxy` |
| **Tesztek** | Engine unit tesztek **COMPLETE**; concurrency **PARTIAL** |
| **DB** | `AuctionAutoBid` tábla |
| **Hátralék** | UI max limit beállítás; éles load teszt |

### 7. Eladói profilok és moderáció

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **Fájlok** | `SellerProfile`, `profil/aukcio/*`, `MarketplaceDispute`, `admin/dashboard/marketplace` |
| **Tesztek** | **UNVERIFIED** manuális |
| **DB** | Igen |
| **Hátralék** | KYC-lite, admin jóváhagyás workflow, report moderáció |

### 8. Aukciós rendelés és fizetés

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **Fájlok** | `AuctionOrder`, `api/auction/checkout`, `stripe-connect-auction.ts` |
| **Tesztek** | **UNVERIFIED** éles Stripe |
| **DB** | Igen |
| **BLOCKED** | **Stripe Connect éles**, eladói kifizetés – külön tulajdonosi OK |
| **Hátralék** | Webhook paid state; Connect onboarding |

### 9. Biztonság, CI, teljesítmény

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** |
| **CI** | Unit/Lint/Typecheck + E2E **PASS**; Semgrep workflow **p/typescript+nodejs**; npm audit triage (zod bump) |
| **Tesztek** | `npm run test:ci` 900+ |
| **Hátralék** | Sentry/Otel transitive highs; load **BLOCKED** staging környezet |

### 10. Élesítés előkészítés

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** → **fokozatos deploy ENGEDÉLYEZVE** (2026-12-05) |
| **Fájlok** | `DEPLOYMENT_GUIDE.md`, `PRODUCTION-CHECKLIST.md`, Railway `gulumen-webshop` |
| **Hátralék** | Staging QA napló; jogi sign-off |

### 11. Folyamatos teljesítés (részleges funkciók befejezése)

| Mező | Érték |
|------|--------|
| **Státusz** | **PARTIAL** (folyamatban) |
| **Hátralék** | AI termékfelismerés; tömeges feltöltés; összevont szállítás — lásd végső jelentés |

---

## Kiegészítő követelmények

### A. WEBSHOP / AUKCIÓ felületváltó

| Státusz | **COMPLETE** (kód) / **UNVERIFIED** éles merge után |
| **Fájlok** | `GulumenChannelSwitcher.tsx`, `CHANNEL_SWITCHER_REQUIREMENTS.md` |
| **Tesztek** | `e2e/auction-shop-channels.spec.ts` |
| **Éles** | Telepíthető `SHOP_CHANNEL_SWITCHER_ENABLED` (default true) |

### B. Prémium UI/UX (`PREMIUM_UI_UX_REQUIREMENTS.md`)

| Terület | Státusz |
|---------|---------|
| Fejléc magasság sync | **COMPLETE** – `useSyncSiteHeaderHeight.ts` |
| Logó fallback | **COMPLETE** – `GulumenLogo.tsx` |
| Aukció hero szövegek | **COMPLETE** |
| Képfeltöltés wizard | **PARTIAL** – `api/me/auction/upload`, `AuctionImageUploader` |
| Értesítési központ | **PARTIAL** – DB + UI + outbid/seller bid; **ending_soon cron** + **won/payment** lezáráskor |
| Demo seed | `seed-auction-demo.ts` (20); **staging** `seed-auction-staging.ts` (32) – **BLOCKED** éles DB-n |
| Aukció fejléc / i18n | **COMPLETE** (de/hu/en/ro, egy váltó sor) |

### C. Feature flag / Coming Soon

| Státusz | **COMPLETE** (deploy körben) |
| **Fájlok** | `feature-flags.ts`, `AuctionPublicGate.tsx`, `auction-api-guard.ts` |
| **Env** | `AUCTION_PUBLIC_ENABLED` (prod default **false**), `SHOP_CHANNEL_SWITCHER_ENABLED` |
| **Tesztek** | `feature-flags.test.ts` |

### D. Shop – változatok, outlet, admin

| Funkció | Státusz | DB |
|---------|---------|-----|
| `/shop`, outlet | **COMPLETE** / **UNVERIFIED** éles | Product |
| ShopProductVariant + admin + CSV | **PARTIAL** | Igen |
| Checkout shop | **COMPLETE** | Order |

---

## Éles deploy prioritás (2026-12-05)

| Csomag | Deploy | Megjegyzés |
|--------|--------|------------|
| Channel switcher + shop chrome | **IGEN** | Nem igényel auction publikus aktiválást |
| `/shop` útvonalak | **IGEN** | Meglévő katalógus |
| Outlet / termékek | **IGEN** | Meglévő DB |
| Variant admin (ha migráció OK) | **IGEN** | Additive migráció |
| Auction UI | **IGEN** kód, **NEM** publikus | `AUCTION_PUBLIC_ENABLED=false` |
| Auction licit/fizetés éles | **NEM** | Flag + Stripe Connect OK |

---

## CoinGate kriptofizetés (shop)

| Tétel | Állapot |
|-------|---------|
| Backend #160 (API, webhook, DB) | **PARTIAL** – merge ágon, sandbox E2E **UNVERIFIED** |
| Admin #161 (`/admin/dashboard/kripto`) | **PARTIAL** |
| Vásárlói UI + `/fizetes/kripto` | **PARTIAL** – demo mód kész |
| `CRYPTO_PAYMENTS_LIVE` éles | **BLOCKED** – tulajdonosi OK |
| USDT (`COINGATE_ENABLE_USDT`) | **PARTIAL** – kód + jogi **UNVERIFIED** |
| Ledger cím (`CryptoPayoutDestination`) | **PARTIAL** – auto kiutalás **MISSING** |
| Aukció / 3. fél crypto elszámolás | **MISSING** |

## Következő fejlesztési kör (agent)

1. Staging: `AUCTION_PUBLIC_ENABLED=true`, migráció, `npm run seed:auction-staging`  
2. Railway cron: `close-auctions`, `auction-notifications`  
3. Teljes manuális QA → `docs/STAGING_TEST_REPORT.md`  
4. Tulajdonosi OK: publikus aukció + Stripe Connect éles  
5. **BLOCKED:** AI vision API, élő eladói kifizetés kulcsok nélkül  

Lásd: `docs/ALLAPOTJELENTES_VEGLEGES_2026_12.md`