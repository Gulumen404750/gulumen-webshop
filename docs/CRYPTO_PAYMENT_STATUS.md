# Gulumen – kriptovalutás fizetési rendszer állapotjelentés

**Dátum:** 2026-12-05 (frissítve: integráció + UI)  
**Ág:** `cursor/coingate-crypto-complete-956c` (PR folyamatban → `main`)  
**Éles viselkedés (alapértelmezett):** checkout UI **rejtett** (`CRYPTO_CHECKOUT_PREVIEW=false`); **live** kikapcsolva (`CRYPTO_PAYMENTS_LIVE=false`).

> Tulajdonosi **tesztüzem**: `CRYPTO_CHECKOUT_PREVIEW=true` + opcionális `CRYPTO_DEMO_MODE=true` (demo státusz, **nem** fizetett rendelés). Valódi láncon fizetés / kiutalás **külön OK** nélkül tilos.

---

## Executive összefoglaló

| Terület | Állapot | Megjegyzés |
|---------|---------|------------|
| CoinGate backend | **PARTIAL** | Merge #160 – API, webhook, treasury |
| Admin kripto | **PARTIAL** | Merge #161 – `/admin/dashboard/kripto` |
| Vásárlói UI | **PARTIAL** | `CryptoCheckoutSection`, `/fizetes/kripto` |
| Live fizetés | **BLOCKED** | `CRYPTO_PAYMENTS_LIVE` + `COINGATE_API_TOKEN` |
| Demo / előnézet | **COMPLETE** (kód) | `CRYPTO_DEMO_MODE` – **UNVERIFIED** E2E sandbox |
| Aukció saját fizetés | **MISSING** | Később shop modell újrahasznosítása |
| 3. fél aukció crypto | **MISSING** | Stripe Connect irány; ne Gulumen tárca |
| Ledger kiutalás | **PARTIAL** | `CryptoPayoutDestination` címek; nincs auto sweep |

**Szolgáltató:** [CoinGate](https://coingate.com) Merchant API v2 (`api-sandbox.coingate.com` / `api.coingate.com`).

---

## 1. Meglévő rendszer ellenőrzése

### 1.1 Integrált szolgáltató

| Mező | Állapot | Részlet |
|------|---------|---------|
| Szolgáltató | **PARTIAL** (ág) | CoinGate – `src/lib/coingate/*` |
| Éles `main` | **MISSING** | Nincs `coingate` fájl a checkout ágon |

**Forrás (ág `cursor/coingate-crypto-step1-eac4`, commit `b4a8fa0`):**

- `src/lib/coingate/client.ts` – `POST /orders`, `GET /orders/:id`
- `src/lib/coingate/config.ts` – sandbox alapértelmezés

### 1.2 Támogatott kriptovaluták (kód szerint)

| Eszköz | Állapot | Megjegyzés |
|--------|---------|------------|
| **SOL** | **PARTIAL** | Engedélyezett `pay_currency` |
| **ETH** | **PARTIAL** | Engedélyezett |
| **USDC** | **PARTIAL** | Engedélyezett |
| **BTC** | **PARTIAL** | Csak `COINGATE_ENABLE_BTC=true` |
| **USDT** | **MISSING** | Nincs az allowlist-ben (`DEFAULT_CRYPTO_PAY_CURRENCIES`) |

Fájl: `src/lib/coingate/assets.ts` (csak a fejlesztési ágon).

A CoinGate által támogatott egyéb coinok **nem** kerültek be a saját validációba – kiterjesztés külön fejlesztés.

### 1.3 Blokklánchálózatok

| Kérdés | Állapot |
|--------|---------|
| Külön chain választó (pl. ERC-20 vs Polygon USDC) | **MISSING** – csak `pay_currency` string (SOL/ETH/USDC) |
| Solana alacsony díj | **UNVERIFIED** – SOL engedélyezett, de nincs éles/sandbox teszt a repóban |
| Hálózati téves fizetés kezelése | **PARTIAL** – webhook mezők `underpaid_amount` / `overpaid_amount` parse-olhatók (`webhook-parse.ts`), dedikált üzleti logika **MISSING** |

### 1.4 Vásárlói fizetési felület

| Elem | Állapot |
|------|---------|
| `/fizetes` kriptó fizetési mód | **MISSING** élesen és a CoinGate ágakon is |
| CoinGate `payment_url` redirect | **PARTIAL** – backend létrehozza (`POST /api/coingate/create`), de **nincs** shop UI ami meghívná |
| QR-kódos fizetés | **UNVERIFIED** – CoinGate hosted oldalon várható; **nincs** saját QR komponens |
| Tárca csatlakozás (MetaMask / WalletConnect / Phantom) | **MISSING** – nincs Web3; `WalletErrorGuard` csak MetaMask hibákat nyel el |

**Éles bizonyíték:** `/fizetes` – kártya/PayPal/Apple Pay/Google Pay/Klarna (`checkout-payment-methods.ts`); `bitcoin` explicit **false** a tesztben.

Képernyőkép (éles, nincs kriptó opció): `/opt/cursor/artifacts/prod-fizetes-no-crypto-1440.png`

### 1.5 Árfolyam / átváltás

| Funkció | Állapot |
|---------|---------|
| Fiat → kriptó árajánlat (CoinGate order) | **PARTIAL** – `price_amount` HUF, `pay_currency` választott eszköz |
| Automatikus SEPA/EUR váltás | **NEM** – `receive_currency: DO_NOT_CONVERT` (a befizetés kriptóban marad a CoinGate merchant egyenlegen) |
| Saját árfolyam rögzítés | **PARTIAL** – `CryptoRateLog` + számított HUF/egység a webhook `pay_amount` alapján |
| Árfolyam érvényességi idő (lock) | **MISSING** – nincs saját quote TTL; CoinGate order lejáratára támaszkodik (**UNVERIFIED**) |

### 1.6 Blokklánc ellenőrzés és visszaigazolás

| Funkció | Állapot |
|---------|---------|
| Webhook callback | **PARTIAL** – `POST /api/coingate/webhook`, callback `token` SHA-256 hash |
| Remote státusz ellenőrzés | **PARTIAL** – `coingateFetchOrder` webhook után (hiba esetén webhook státusz marad) |
| `paid` → shop rendelés | **PARTIAL** – `handle-paid.ts`: `setOrderPaid`, foglalás, email, production dispatch |
| Idempotencia | **PARTIAL** – tesztek + ledger `txHash` unique / `coingate:order:{id}` |
| Tranzakció megerősítések száma | **MISSING** – nincs saját node/RPC; CoinGate **UNVERIFIED** |

### 1.7 Rendeléskezelés összekötés

| Csatorna | Állapot |
|----------|---------|
| Webshop `Order` | **PARTIAL** (ág) – `CryptoPayment.orderId` → meglévő `setOrderPaid` |
| `PaymentTransaction` (Stripe) | **COMPLETE** élesen – külön modell; crypto **nem** használja |
| Aukció `AuctionOrder` | **MISSING** |
| Outlet (fix ár) | **UNVERIFIED** – ha outlet továbbra is shop `Order`, elméletileg ugyanaz az API; **nincs** UI |

### 1.8 Hová érkezik a kriptó?

| Kérdés | Válasz |
|--------|--------|
| Cél | CoinGate merchant wallet / egyenleg (**szolgáltatói custody**) |
| `DO_NOT_CONVERT` | A kód szándékosan **nem** vált euróra automatikusan |
| Saját hideg tárca / Ledger elszámolás | **MISSING** – `forwardStatus: nincs_tovabbitva` a főkönyvben; `unswept.ts` admin riport (**PARTIAL** 2. lépés) |
| Ledger hardveres tárca közvetlen fizetés | **MISSING** – vásárló fizethet CoinGate-en keresztül saját tárcával (beleértve Ledger Live-on keresztül is), de **nincs** natív Ledger integráció |

### 1.9 Hiányzó környezeti változók (`.env.example` a fejlesztési ágon)

| Változó | Kötelező | Leírás |
|---------|----------|--------|
| `COINGATE_API_TOKEN` | Igen | API Bearer token (sandbox vagy éles) |
| `COINGATE_SANDBOX` | Ajánlott | `true` default |
| `COINGATE_WEBHOOK_SECRET` | Ajánlott | Callback token generálás/ellenőrzés kiegészítő réteg |
| `COINGATE_ENABLE_BTC` | Opcionális | `true` → BTC engedélyezés |
| `DATABASE_URL` | Igen | `CryptoPayment` migráció |

**Éles `main` `.env.example`:** ezek a sorok **hiányoznak**.

Beállítás helye: **Railway** → megfelelő service → **Variables** (értékeket ne írd chatbe).

### 1.10 Tranzakciós és szolgáltatói költségek

| Forrás | Állapot |
|--------|---------|
| CoinGate díjtáblázat a kódban | **PARTIAL** – `src/lib/crypto-treasury/cost-calculator.ts` (2. lépés): **becsült** százalékok, nem élő API |
| Láncköltség (gas) | **UNVERIFIED** – vásárló fizeti; Solana vs ETH **nincs** modellezve külön |
| Konverziós díj | **N/A** – `DO_NOT_CONVERT` |

---

## 2. Támogatott kriptovaluták – részletes

| Coin | Integráció | Lánc a kódban | Megjegyzés |
|------|------------|---------------|------------|
| BTC | **PARTIAL** (flag) | implicit | Alapból ki |
| ETH | **PARTIAL** | implicit | |
| SOL | **PARTIAL** | implicit | Alacsony díj – **nincs** load/QA |
| USDC | **PARTIAL** | implicit | Stablecoin |
| USDT | **MISSING** | — | Hozzáadás = allowlist + CoinGate kompatibilitás |

---

## 3. WEBSHOP és AUCTION – újrafelhasználhatóság

| Használati eset | Állapot | Megjegyzés |
|----------------|---------|------------|
| Gulumen webshop (saját termékek) | **PARTIAL** | Backend API + order flow az ágon; **UI + merge** kell |
| Fix áras Outlet | **PARTIAL** | Ugyanaz a `Order` modell lehetséges; outlet áthelyezés aukcióra külön projekt |
| Saját aukció – nyertes fizetés | **MISSING** | Aukció: `stripe-connect-auction.ts` élesen; nincs crypto ág |
| Más eladók aukciói – elszámolás | **MISSING** | Connect / marketplace payout **BLOCKED**; crypto marketplace **MISSING** |
| 3. fél jogi / engedély | **BLOCKED** | Pénzügyi szolgáltatás / MSB / VASP kérdések – **nincs** implementáció, szakmai/jogi review szükséges |

---

## 4. Biztonság és pénzügyi ellenőrzés

| Terület | Állapot |
|---------|---------|
| Összeg pontosság (HUF) | **PARTIAL** – rendelés `totalHuf` → CoinGate `price_amount` |
| Árfolyam rögzítés | **PARTIAL** – webhook utáni számítás, hiányos adatnál `note` |
| Megerősítések | **UNVERIFIED** – CoinGate-re bízva |
| Rossz hálózat / eszköz | **MISSING** – nincs saját validáció |
| Részleges / túlfizetés | **MISSING** – mezők ismertek, automatizmus nincs |
| Visszatérítés | **MISSING** – státusz `refunded` label admin UI-ban, folyamat nincs |
| Számlázás / adó | **MISSING** – nincs NAV/számla integráció crypto-specifikusan |
| API kulcsok | **COMPLETE** (tervezés) – env-ben, nincs forráskódban |
| Privát kulcs / seed a repóban | **COMPLETE** – nincs ilyen |

---

## 5. Kategóriák szerinti összefoglaló

### COMPLETE (éles `main`-en)

- Fiat fizetés: **Stripe** (kártya, PayPal, Apple/Google Pay, Klarna) – `payment-provider.ts`, `checkout-payment-methods.ts`
- `PaymentTransaction` + webhook CAS – `payment-transactions.ts`, `api/payments/webhook`

### COMPLETE (csak fejlesztési ág, unit teszt)

- CoinGate callback token hash + timing-safe ellenőrzés – `callback-token.ts`
- Webhook feldolgozás mock tesztek – `process-webhook.test.ts`, `treasury.test.ts`

### PARTIAL

- CoinGate backend (create / webhook / status)
- Prisma: `CryptoPayment`, `CryptoLedgerEntry`, `CryptoRateLog`
- Admin: `/admin/dashboard/kripto`, `GET /api/admin/crypto`, treasury export/riport
- Rendelés `paid` állapot átállítás crypto webhooknál

### MISSING

- Vásárlói checkout UI, QR saját implementáció, WalletConnect
- USDT, explicit chain választó
- Aukció / több eladó crypto elszámolás
- Visszatérítés, túl-/alulfizetés automatika
- Éles deploy, `main` merge

### BROKEN

- Nincs bizonyított **BROKEN** állapot (a funkció egyszerűen nincs élesen).

### UNVERIFIED

- CoinGate sandbox/éles end-to-end fizetés
- QR és tárcafolyamat (hosted oldal)
- Solana alacsony díj éles mérés
- Láncon megerősítések száma

### BLOCKED

- Éles kriptofizetés aktiválása (tulajdonosi OK + PR merge + env)
- 3. fél marketplace crypto payout (jogi + Stripe Connect párhuzam)
- Ledger / saját cold wallet automatikus sweep (nincs implementálva)

---

## 6. Fájlok, API-k, modellek (fejlesztési ág)

### Git ágak / PR-k

| PR | Ág | Tartalom |
|----|-----|----------|
| [#160](https://github.com/Gulumen404750/gulumen-webshop/pull/160) | `cursor/coingate-crypto-step1-eac4` | Backend + DB + treasury |
| [#161](https://github.com/Gulumen404750/gulumen-webshop/pull/161) | `cursor/coingate-crypto-step2-aada` | Admin kripto dashboard |
| [#162](https://github.com/Gulumen404750/gulumen-webshop/pull/162) | `cursor/print-queue-step3-e739` | Print queue + treasury bővítés |

### API végpontok (ág)

- `POST /api/coingate/create`
- `POST /api/coingate/webhook`
- `GET /api/coingate/status/[orderId]`
- `GET /api/admin/crypto` (admin auth)

### Prisma (ág)

- `prisma/migrations/20261203120000_crypto_coingate_treasury/`
- Modellek: `CryptoPayment`, `CryptoLedgerEntry`, `CryptoRateLog`

### Tesztek (ág)

```bash
npm run test:ci -- src/lib/coingate          # ~10 teszt (PR #160 szerint)
npm run test:ci -- src/app/api/admin/crypto
npm run test:ci -- src/lib/crypto-treasury
```

---

## 7. Következő lépések (nem most végrehajtva)

1. Tulajdonosi döntés: CoinGate merge `main`-re vs. várakozás.
2. Vásárlói UI: `/fizetes` + eszközválasztó + `payment_url` redirect.
3. USDT / hálózat választás (ha CoinGate API engedi).
4. Sandbox E2E + `STAGING_TEST_REPORT` crypto szekció.
5. Aukció: külön `AuctionOrder` + szimulált fizetés (minta Stripe teszt).
6. Jogi review: MSB/VASP, számlázás, 3. fél eladók.

---

## 8. Képernyőképek

| Fájl | Tartalom |
|------|----------|
| `/opt/cursor/artifacts/prod-fizetes-no-crypto-1440.png` | Éles `/fizetes` – **nincs** kripto fizetési mód |
| Admin `/admin/dashboard/kripto` | **Nincs** élesen; csak a #161 ág PR diff-jében |

---

*Utolsó ellenőrzés: forrás `main` @ `807c72f` és git ágak `b4a8fa0` … `782d87a`.*