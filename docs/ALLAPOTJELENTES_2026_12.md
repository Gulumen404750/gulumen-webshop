# Gulumen Shop & Auction – állapotjelentés (2026-12-05)

## Összefoglaló

A **GULUMEN SHOP** továbbra is a meglévő fix áras rendszer (`/shop`, kosár, `/api/checkout`).  
A **GULUMEN AUCTION** piactér **MVP szinten implementálva**: licit motor, API-k, vevői/eladói profil aloldalak, admin marketplace modul, panasz és értékelés, AI szöveg javaslat, Stripe Checkout előkészítés (teszt kulcs).

**Éles deploy / éles DB migráció / live fizetés:** nem történt – tulajdonosi jóváhagyás szükséges.

## SHOP vásárlási folyamat (bizonyított)

1. Böngészés: `/shop` → termék → `/termek/[slug]`
2. Kosár: `CartContext` → `/kosar`
3. Fizetés: `/fizetes` → `POST /api/checkout` → Stripe/PayPal/Klarna (env-függő)
4. Rendelés: e-mail + `/profil/rendelesek`

**Új:** méret/SKU változat admin + CSV import/export a termék adminban és `/api/admin/products/variants/*`.

## AUCTION vásárlási folyamat (MVP)

1. Böngészés: `/auction`, kategória/állapot: `/auction/categories`
2. Licit: `/auction/[id]` → `POST /api/auction/listings/[id]/bids`, proxy: `PUT .../proxy`
3. Lezárás: cron `POST /api/cron/close-auctions` → `AuctionOrder` `pending_payment`
4. Fizetés: `/profil/aukcio/vasarlas` → `POST /api/auction/checkout` → Stripe Checkout URL (ha `STRIPE_SECRET_KEY`; Connect account opcionális `STRIPE_CONNECT_ACCOUNT_ID`)
5. **Nincs** shop kosár keveredés (`inventory-channel-lock`, külön API)

## Vezérlőpultok

| Szerep | Útvonal |
|--------|---------|
| Vevő (licit) | `/profil/aukcio/licitjeim` |
| Eladó | `/profil/aukcio/hirdeteseim` |
| Megnyert / fizetés | `/profil/aukcio/vasarlas` |
| Központ | `/profil/aukcio` |
| Admin marketplace | `/admin/dashboard/marketplace` |

## Tesztelés

| Típus | Eredmény |
|-------|----------|
| Unit (Vitest) | **913** sikeres |
| Typecheck | sikeres |
| Playwright | `e2e/auction-shop-channels.spec.ts` (shop + auction UI) |
| Terhelés 100k | **nem futott** – staging javasolt |
| Stripe Connect live | **N/A** – csak teszt kulcs |

## Külső szolgáltatások

| Kulcs | Állapot |
|------|---------|
| `DATABASE_URL` | migráció fájlok a repóban |
| `STRIPE_SECRET_KEY` | aukció checkout-hoz (sk_test) |
| `STRIPE_CONNECT_ACCOUNT_ID` | opcionális |
| `OPENAI_API_KEY` | AI hirdetés szöveg (opcionális) |
| `CRON_SECRET` | aukció lezárás cron |

## Hiányzó / következő

- Teljes Stripe Connect eladói onboarding (Express/Standard) élesben
- Jogi szakértői review (`docs/LEGAL_CHECKLIST.md`)
- Admin shop variant bulk UI finomítás, szlovák i18n
- Skálázás/load teszt stagingen

## Zárt béta

**Feltételesen alkalmas** staging + migráció + env + manuális QA után (shop erős, auction MVP).

PR: https://github.com/Gulumen404750/gulumen-webshop/pull/175