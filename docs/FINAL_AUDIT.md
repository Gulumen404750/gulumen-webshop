# Gulumen Shop & Auction – végső technikai audit (10/10)

**Dátum:** 2026-12-05  
**Repo ág (audit pillanat):** `cursor/shop-auction-routes-956c` / `main` funkcionális bázis  
**Módszer:** forráskód- és sémaellenőrzés, `npm run test:ci`, `npm run typecheck`; **nem** teljes éles E2E minden üzleti folyamatra; **nincs** 100k terheléses futás ebben a környezetben.

## Executive summary

| Terület | Állapot |
|---------|---------|
| **GULUMEN SHOP** (fix áras webshop) | **Részben éles-képes** – katalógus, kosár, checkout, rendelés, admin, gamification, 3D termék opciók a kódban; egyes CI tesztek és env-függő integrációk hiányosak. |
| **GULUMEN AUCTION** (piactér + motor) | **Nincs megvalósítva** – nincs Prisma aukciómodell, nincs licit API, nincs proxy motor, nincs `/auction` UI a repóban (csak követelmény-doksik). |
| **SHOP / AUCTION elkülönítés** | **Követelmény szinten dokumentálva**, **kódban nem teljesült** (2–8. szakasz nem implementálva). |
| **Zárt béta (teljes marketplace)** | **Nem alkalmas** – csak shop részlegesen; aukció és marketplace fizetés hiányzik. |
| **Zárt béta (csak shop)** | **Feltételesen** – staging + env + manuális QA + CI javítás után tulajdonosi döntés. |

## Mi számít „késznek” ebben az auditban

- **BIZONYÍTOTT:** automatizált teszt zöld **vagy** manuális/staging E2E leírás ebben a dokumentumban / `TEST_RESULTS.md`-ben.
- **LÉTEZIK, NEM BIZONYÍTOTT:** komponens/tábla van, de nincs friss integrációs teszt.
- **HIÁNYZIK:** nincs releváns kód/séma.

## Shop – funkcionális térkép (rövid)

| Funkció | Állapot | Bizonyíték / hivatkozás |
|---------|---------|-------------------------|
| Regisztráció / login | BIZONYÍTOTT (unit) + UNVERIFIED (E2E éles) | `src/app/api/auth/*`, `e2e/auth.spec.ts` |
| Termékkatalógus | BIZONYÍTOTT (részben) | `/termekek`, `GET /api/products`, vitest |
| 3D szín/anyag kosár | UNVERIFIED E2E | `ProductPageContent.tsx`, `docs/AHOL_TARTUNK_2026_02.md` |
| Kosár | BIZONYÍTOTT (unit) | `CartContext`, `e2e/cart.spec.ts` |
| Checkout / fizetés | PARTIAL | `POST /api/checkout`, Stripe env-függő; `e2e/checkout.spec.ts` |
| Rendelés e-mail | BIZONYÍTOTT (unit) | `order-email.test.ts` |
| Admin termékek/rendelések | BIZONYÍTOTT (unit, API tesztek) | `src/app/admin/dashboard/*` |
| Méretváltozatonkénti készlet/SKU (outlet példa) | **HIÁNYZIK** | `variants` Json egyszerű; nincs `shopVariants` költség/profit |
| CSV tömeges import shop | **HIÁNYZIK** | — |
| `/shop`, `/auction` útvonalak | **HIÁNYZIK** | csak `docs/MASTER_REQUIREMENTS.md` |

## Auction – funkcionális térkép

Minden alábbi tétel: **HIÁNYZIK** (2026-12-05 grep: `auction` csak `docs/`-ban).

- Nyilvános piactér, eladói profil, hirdetésfeltöltés
- Kézi / proxy (automatikus) licitálás
- Licitlépcső, anti-sniping, lezárás, nyertes
- Aukciós fizetés, jutalék, eladói kifizetés (Connect)
- Megfigyelőlista, licittörténet, értékelések

## Két vásálasási rendszer elkülönítése

| Szabály | Kódban |
|---------|--------|
| Shop kosár ≠ aukciós fizetés | **N/A** – nincs aukciós kosár/fizetés |
| Közös `User` fiók | **IGEN** – `User` modell; `/profil` (nincs `/account` redirect) |
| Készlet ne legyen shop + aukció párhuzamosan | **HIÁNYZIK** – `inventory-channel-lock` nincs a repóban |

## Skálázhatóság (szakértői becslés, nem mért)

| Szint | Shop (jelenlegi monolit) | Auction (ha megépül) |
|-------|--------------------------|----------------------|
| ~100 MAU | Railway + Postgres elegendő lehet | — |
| ~1k | Redis (rate limit) ajánlott | licit burst → DB lock + queue |
| ~10k | read replica, CDN, worker cron | külön licit szolgáltatás / sor |
| ~100k | sharding nem tervezett | **nem tervezett** ebben a repóban |

**Terheléses teszt:** ebben a futásban **nem** futott (külön staging + k6/Artillery szükséges).

## Javítások ebben az audit-körben

- **Nincs üzleti kód javítás** – csak dokumentáció és állapotfeltárás (10. szakasz szerint).
- Ismert CI hiba: `page.payment-methods.wiring.test.ts` (2 failing) – lásd `TEST_RESULTS.md`.

## Következő lépések (tulajdonosi prioritás)

1. 2. szakasz: `/shop` + `/auction` shell, redirectek, channel nav.
2. 3–5. szakasz: Prisma aukció + proxy bidding motor + tesztek.
3. 7. szakasz: Stripe Connect terv stagingben (doksi: `DEPLOYMENT_GUIDE.md`).
4. CI wiring teszt szinkron.
5. Jogi szakértői review (`LEGAL_CHECKLIST.md`).

## Kapcsolódó dokumentumok

`TEST_RESULTS.md`, `SECURITY_REPORT.md`, `LEGAL_CHECKLIST.md`, `DEPLOYMENT_GUIDE.md`, `USER_GUIDE.md`, `ADMIN_GUIDE.md`, `FEATURE_STATUS.md`, `PROJECT_PROGRESS.md`.