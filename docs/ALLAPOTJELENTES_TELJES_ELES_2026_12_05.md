# Gulumen – teljes éles állapotjelentés (2026-12-05)

**Éles commit:** [`/api/build-info`](https://www.gulumen.com/api/build-info)  
**Railway:** welcoming-balance → gulumen-webshop (utolsó sikeres deploy ellenőrizve)

---

## 1. Railway telepítés

| Ellenőrzés | Eredmény |
|------------|----------|
| Deploy státusz | **SUCCESS** (`bcd5f2e` kripto radio javítás; előtte `6bf046a` nagy csomag) |
| Éles SHA egyezés | **Igen** – build-info = main |
| Health | `/api/health/live` → 200 |
| DB migráció | `scripts/start.js` → `prisma migrate deploy` induláskor |
| Backup | Postgres backup indítva nagy deploy előtt |

---

## 2. Követelménylista – állapot

| Követelmény | Állapot | Megjegyzés |
|-------------|---------|------------|
| WEBSHOP / AUKCIÓ elkülönítés + váltó | **COMPLETE** | `/shop`, `/auction`, `GulumenChannelSwitcher` |
| Outlet az aukción | **COMPLETE** | `/auction/outlet`, `/shop/outlet` → redirect |
| 3D marketing csökkentése | **PARTIAL** | Nav „Rendelésre készülő” (4 nyelv); termékoldal 3D viewer megmaradt |
| Márka / prémium UI | **COMPLETE** | Korábbi PR #175 + main |
| Aukció feltöltés, licit, robot | **PARTIAL** | Kód kész; **tulajdonosi előnézet** kell (`AUCTION_PREVIEW_EMAILS` / @gulumen.com) |
| Fotó feltöltés | **PARTIAL** | API `/api/me/auction/upload`; wizard több kép **TODO** |
| Eladói / vevői vezérlőpult | **PARTIAL** | `/profil/aukcio/*`; éles teszt bejelentkezéssel |
| CSV import/export | **PARTIAL** | Admin shop variant; aukció bulk API |
| CoinGate backend | **PARTIAL** | Éles kód; **live ki** |
| Kripto admin | **COMPLETE** (kód) | `/admin/dashboard/kripto` – owner belépés |
| Kripto vásárlói UI | **COMPLETE** (demo) | `CRYPTO_CHECKOUT_PREVIEW=true`; radio javítás `bcd5f2e` |
| Logó → kezdőlap `/` | **COMPLETE** | `GulumenHomeLogoLink` (deploy után) |
| Nyilvános aukció | **OFF** | `AUCTION_PUBLIC_ENABLED=false` |
| Valódi kripto / kifizetés | **OFF** | Szándékos |

---

## 3. Kriptorendszer részletesen

| Terület | Állapot |
|---------|---------|
| CoinGate create / webhook / status API | **PARTIAL** – unit teszt; éles live **BLOCKED** |
| Támogatott coinok | SOL, ETH, USDC; BTC (`COINGATE_ENABLE_BTC`); USDT (`COINGATE_ENABLE_USDT`) |
| Hálózat UI | SOL/ETH/BTC/TRON/Polygon/Base választó; CoinGate ticker egyeztetés **UNVERIFIED** |
| Árfolyam | Demo becslés / CoinGate `pay_amount`; treasury `CryptoRateLog` webhooknál |
| QR / tárca | CoinGate `payment_url` (live); demo oldal token nélkül |
| Automatikus paid | **Csak webhook** (+ remote fetch); böngésző return **nem** állít paidre |
| Rendelés | `paymentMethod: crypto` → `crypto_pending` → Coingate create |
| Ledger kiutalás prep | `CryptoPayoutDestination` + admin API; **nincs auto sweep** |
| DB | Éles Postgres – migrációk fent |

---

## 4. Tulajdonosi tesztüzem

1. Bejelentkezés: `AUCTION_PREVIEW_EMAILS=<email>` Railway-on **vagy** `@gulumen.com`.
2. `/auction` – teljes piactér (nem Coming Soon).
3. Szimulált aukciós fizetés: `AUCTION_SIMULATED_PAYMENTS=true`.
4. Kripto: `/fizetes` – demo; `CRYPTO_PAYMENTS_LIVE=false`.

---

## 5. Tőled hiányzó beállítások

| Mi | Env / lépés |
|----|-------------|
| **Saját e-mail az aukció előnézethez** (ha nem @gulumen.com) | `AUCTION_PREVIEW_EMAILS` |
| **CoinGate sandbox/éles** | `COINGATE_API_TOKEN`, `COINGATE_WEBHOOK_SECRET`, callback URL |
| **Éles kriptofizetés** | `CRYPTO_PAYMENTS_LIVE=true` + fenti + **külön OK** |
| **USDT / BTC engedély** | `COINGATE_ENABLE_USDT=true`, `COINGATE_ENABLE_BTC=true` + merchant/jogi |
| **Nyilvános aukció** | `AUCTION_PUBLIC_ENABLED=true` + **külön OK** |
| **Valódi aukciós Stripe Connect** | `STRIPE_SECRET_KEY` éles + Connect onboarding |
| **AI fordítás / vision** | `DEEPL_API_KEY` vagy `OPENAI_API_KEY`; `AUCTION_VISION_*` |

---

## 6. Tesztek (agent VM)

- `npm run test:ci` – 944+ passed  
- `npm run build` – OK  
- Éles curl: `/api/crypto/config` visible+demo

---

## 7. Következő önálló lépések (nem kér új OK-t)

- CoinGate sandbox E2E stagingen  
- 3D marketing maradék szövegek (kosár blokk már semleges HU/EN/DE/RO nav)  
- Többképes listing wizard  
- PR #160/#161 GitHub zárás (tartalom main-en)