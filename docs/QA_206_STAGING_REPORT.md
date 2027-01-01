# #206 QA jelentés – Railway staging + labor

**Dátum:** 2026-12-06 (Europe/Budapest)  
**Ágak:** labor `cursor/qa-live-bid-lab-956c`, tesztek/jelentés `cursor/auction-qa-206-tests-956c`  
**Éles:** nem használva (nincs licit, deploy, fizetés).

---

## Railway staging – blokk

| Ellenőrzés | Eredmény |
|------------|----------|
| MCP Railway projektek (`list-projects`) | **Nincs** `gulumen-webshop-staging` service |
| Elérhető webshop service | `welcoming-balance` → `gulumen-webshop` → **`www.gulumen.com` (éles)** |
| `welcoming-truth` → `gulumen-webshop` | Domain **nélkül**, healthcheck fail – nem staging QA |
| `https://staging.gulumen.com/api/build-info` | **SSL/connect hiba** – host nem válaszol |
| Git `origin/staging` ág | Létezik, de **nincs hozzá kötött publikus staging URL** az agent számára |

**Hiányzik a staging QA-hoz (tulajdonosi lépés):**

1. Railway service **`gulumen-webshop-staging`** (név pontosan), külön Postgres, branch **`staging`** → deploy success.
2. Publikus HTTPS host: `*.up.railway.app` vagy `staging.gulumen.com` CNAME.
3. Variables: `NEXT_PUBLIC_APP_URL` (staging host), **új** `JWT_SECRET` / `ADMIN_API_KEY`, `STAGING_DATABASE_CONFIRM=1`, `AUCTION_PUBLIC_BETA` vagy `AUCTION_PUBLIC_ENABLED=true`, fizetés/e-mail sandbox vagy üres.
4. GitHub **`RAILWAY_TOKEN_STAGING`** (opcionális CLI) + one-off shell: `npx prisma migrate deploy`, `ALLOW_QA_LIVE_BID_LAB=1 STAGING_DATABASE_CONFIRM=1 QA_LAB_PASSWORD='…' npm run qa:live-bid-lab:reset` – **ne** a lokális `TestPassword123!`.
5. Agent MCP hozzáférés a staging projekthez (jelenleg más projektek látszanak, a staging service nem).

**Következmény:** A kötelező **HTTPS + `next start` + staging DB** böngészős forgatást **nem futtattam** – élesre nem váltottam.

---

## Helyettesítő: lokális labor, production build

| Elem | Beállítás |
|------|-----------|
| DB | `gulumen_qa_lab` (lokális Postgres) |
| Build | `NODE_ENV=production npm run build` |
| Szerver | `npx next start -p 3010 -H 127.0.0.1` + `QA_LAB_ALLOW_HTTP=1` |
| Jelszó | Lokális labor alapértelmezett (staging szabály szerint stagingen **külön** `QA_LAB_PASSWORD`) |

---

## Automatizált tesztek (nem éles)

| Teszt | Környezet | Eredmény |
|-------|-----------|----------|
| `auction-bidding-engine` 12b/12c (1600 plafon, 1700 győz) | Vitest | **PASS** |
| `auction-service.integration` idempotency + parallel bids | `INTEGRATION_AUCTION_TEST=1` + QA DB | Lefuttatás: lásd alább |
| `e2e/auction-206-ceiling-ui.spec.ts` | Playwright, 2 context, **UI dt/dd** poll | Lefuttatás: lásd alább |

### Licitbiztonság (kód + integráció)

- **Idempotency:** `placeAuctionBid` előtt `idempotencyKey` → meglévő `auctionBid` visszaadása, `duplicate: true` (`auction-service.ts`).
- **Tranzakció:** egy licit = egy `prisma.$transaction`; listing `version` increment; **nincs** `SELECT FOR UPDATE` / optimista `where: { version }` – párhuzamos írás race: audit javaslat (nem javítva ebben a körben).
- **Új integrációs teszt:** párhuzamos két vevő licitje → egyetlen `currentPriceHuf` = max bid, egyedi bid id-k.

---

## Tesztpontok – eredmény (labor, production `next start`)

**Környezet:** `http://127.0.0.1:3010`, `npx next start`, `NODE_ENV=production`, `QA_LAB_ALLOW_HTTP=1`, QA DB, Playwright Chromium 2 context.  
**Staging HTTPS:** nem futott (blokk fent).

| # | Leírás | Elvárt | Tényleges | UI idő | Állapot |
|---|--------|--------|-----------|--------|---------|
| R1 | 100 Ft lépés; A plafon **1600**; A vezet **1600**-on (B 1500 után robot counter) | Ár 1600, A vezet | UI + „Te vezetsz” | ~800 ms várakozás után | **PASS** |
| R2 | B **1700** licit; robot **nem** licitál 1600 fölé | B vezet 1700 | Ár 1700, A „Túllicitáltak” | B **202 ms**, A **1890 ms** | **PASS** |
| L1 | Másik ablak UI ár/licit (nem API poll teszt) | ~2 s poll a passzív nézeten | A oldal ~**1,9 s** (≈ `POLL_MS=2000`) | lásd R2 | **PASS** |
| L2 | Piszkozat **1800** poll alatt; mentett plafon **1600** | Mező + `/live` | `input=1800`, `autoBidMaxHuf=1600` | +5 s ablak | **PASS** |
| L3 | B nem látja A plafonját | API `null` | `viewer.autoBidMaxHuf=null` | – | **PASS** |
| S1 | Idempotency duplicate | 2× ugyanaz a key → 1 bid | `duplicate: true` 2. hívás | Vitest 713 ms | **PASS** |
| S2 | Párhuzamos licit konzisztencia | Egy `currentPriceHuf` = max bid | `Promise.all` 2 vevő, egyedi bid id-k | Vitest | **PASS** |
| E1 | Motor 1600/1700 (unit) | 12b, 12c | 15/15 engine teszt | – | **PASS** |

**Megjegyzés (UI idő):** a licitáló saját ablakban az `onAfterMutation` azonnal lekéri a `/live`-ot (**~200 ms**); a **passzív** ablak a **2 mp-es** `setInterval` pollra vár (**~1890 ms** – elfogadható eltérés).

---

## Stagingre előkészített parancs (amint van URL)

```bash
export PLAYWRIGHT_BASE_URL=https://<staging-host>
export QA_LAB_PASSWORD='<egyedi-staging-jelszó>'
# Railway one-off shell, staging DATABASE_URL:
ALLOW_QA_LIVE_BID_LAB=1 STAGING_DATABASE_CONFIRM=1 QA_LAB_PASSWORD="$QA_LAB_PASSWORD" npm run qa:live-bid-lab:reset

npx playwright test e2e/auction-206-ceiling-ui.spec.ts
```