# Változásnapló (projekt szint)

Formátum: dátum – rövid leírás.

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