# Gulumen – master teljesítési ellenőrzőlista

Utolsó frissítés: **2026-12-05**  
Státuszok: **COMPLETE** | **PARTIAL** | **MISSING** | **BROKEN** | **UNVERIFIED** | **BLOCKED**

**Éles állapot (www.gulumen.com):** deploy **SUCCESS** `main` @ **`d8093ed`** (2026-12-05 14:13 UTC).  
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
| **DB** | Készlet lock **memória Map** élesben – **PARTIAL** (nem perzisztens DB) |
| **Hátralék** | DB-szintű channel lock; `/account` alias; teljes ShopFooter elkülönítés |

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
| **Hátralék** | Outbox/webhook mint shop; rate limit licit; inventory lock DB |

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
| **CI** | PR #175: **Unit/Lint/Typecheck + E2E PASS**; **npm audit + Semgrep FAIL** (dependency/SAST, nem funkcionális regresszió) |
| **Tesztek** | `npm run test:ci` ~913+ |
| **Hátralék** | Audit finding triage; 100k load **BLOCKED** staging |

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
| **Hátralék** | Checklist frissítés minden körben; hiányzó auction notification típusok cronból |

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
| Értesítési központ | **PARTIAL** – DB + UI + outbid/seller bid; ending_soon/won cron **MISSING** |
| Demo seed 20 aukció | **COMPLETE** script – **BLOCKED** éles DB-n |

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

## Következő fejlesztési kör (agent)

1. `main` merge PR #175 + deploy Railway  
2. Backup Postgres + `AUCTION_PUBLIC_ENABLED=false` éles env  
3. Éles smoke: `/shop`, `/auction` (coming soon), váltó  
4. Notification cron (ending_soon, won)  
5. DB inventory channel lock  