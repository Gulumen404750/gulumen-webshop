# Gulumen – éles telepítés jelentés (2026-12-05)

## Összefoglaló

Tulajdonosi engedéllyel az összes **biztonságosan tesztelt** elkészült fejlesztés integrálva a `main` ágra és Railway **welcoming-balance / gulumen-webshop** éles szolgáltatásra telepítve.

**Nem aktiválva** (külön OK nélkül):

- Nyilvános aukció (`AUCTION_PUBLIC_ENABLED` továbbra is `false` a látogatóknak)
- Valódi CoinGate láncon fizetés (`CRYPTO_PAYMENTS_LIVE=false`)
- Valódi aukciós Stripe Connect kifizetés harmadik fél eladóknak

## Most került fel (új / korábban csak ágon)

| Terület | Állapot élesen |
|---------|----------------|
| CoinGate backend (#160) | Kód + migráció; fizetés live **ki** |
| Kripto admin (#161) | `/admin/dashboard/kripto` |
| Kripto checkout UI | `CRYPTO_CHECKOUT_PREVIEW=true` → tulajdonosi/demo |
| Aukció teljes UI | Tulajdonosi előnézet bejelentkezéssel |
| Outlet | `/auction/outlet` (shop redirect) |
| Szimulált aukciós fizetés | `AUCTION_SIMULATED_PAYMENTS=true` |
| Channel switcher, shop/auction | Korábban #175 – már main-en |

## Korábban már élesen

- Stripe shop checkout (kártya, PayPal, tárcák, Klarna)
- Termékek, kosár, rendelés, admin shop
- Bunny CDN, pontok, kuponok

## Tulajdonosi tesztüzem

1. **Aukció:** jelentkezz be `AUCTION_PREVIEW_EMAILS`-ben felsorolt e-maillel vagy `@gulumen.com` fiókkal (`AUCTION_PREVIEW_ALLOW_GULUMEN_DOMAIN=true`). Ne a „Hamarosan” oldalt látod.
2. **Kripto:** `/fizetes` – kriptó blokk; demo mód token nélkül is (`CRYPTO_DEMO_MODE=true`).
3. **Szimulált aukciós fizetés:** megnyert tételnél checkout – Stripe hiba esetén szimulált `paid` (nem valódi pénz).

## Hiányzó / nem integrált

| Elem | Ok |
|------|-----|
| Nyitott PR #160/#161 (GitHub) | Tartalom merge-elve közvetlenül `main`-be; PR-ek manuálisan zárhatók |
| Teljes 3D marketing eltávolítás | Csak nav/fő címke; termékoldal 3D viewer megmaradt ahol volt |
| CoinGate sandbox E2E éles DB-n | Live off; külön staging ajánlott |
| Harmadik fél crypto elszámolás | Szándékosan nincs |
| Wizard többképes feltöltés | Nincs kész |

## Tesztek

- `npm run typecheck` – OK
- `npm run test:ci` – **944** passed (1 file skipped)
- `npm run build` – OK

## Railway env (éles ajánlott)

Lásd `docs/ENV.md` – kiemelve: `AUCTION_PREVIEW_EMAILS`, `AUCTION_STAFF_PREVIEW`, `AUCTION_SIMULATED_PAYMENTS`, `CRYPTO_CHECKOUT_PREVIEW`, `CRYPTO_DEMO_MODE`, `CRYPTO_PAYMENTS_LIVE=false`.

## Commit ellenőrzés

Éles (2026-12-05): `GET https://www.gulumen.com/api/build-info` → **`6bf046a711dabb5b02a44306092f420beb58ac1c`** (`main`).

Railway: **welcoming-balance / gulumen-webshop** – Postgres backup indítva deploy előtt; env frissítve (aukció előnézet, kripto demo).