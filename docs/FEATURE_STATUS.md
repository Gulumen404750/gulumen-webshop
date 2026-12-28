# Funkcióállapot – Gulumen Shop & Auction

Státuszok: **COMPLETE** | **PARTIAL** | **MISSING** | **BROKEN** | **UNVERIFIED**  
Utolsó frissítés: 2026-12-28

## SHOP

| Funkció | Státusz | Hivatkozás |
|---------|---------|------------|
| Termékkatalógus | COMPLETE | `GET /api/products`, `/termekek` |
| Termékoldal / galéria / 3D | PARTIAL | `/termek/[slug]`, `ProductPageContent.tsx`; név: `getProductName` (`nameEn`/`nameDe`/`nameRo`) |
| Visszaküldés / főoldali bizalom | PARTIAL | `/visszakuldes` 3D szöveg; főoldali nem ellenőrzött vélemények rejtve |
| 3D anyag + szín kosár | UNVERIFIED E2E | `cart-line.ts`, `AHOL_TARTUNK_2026_02.md` |
| Kosár | COMPLETE | `CartContext`, `gulumen-cart` |
| Megjelenítési pénznem (ország, nem nyelv) | COMPLETE | `DisplayCurrencyContext`, `VisitorCurrencyMenu` |
| Checkout + Stripe | PARTIAL | `api/checkout`; vegyes kosár tiltva (`mixed_cart_blocked`); webhook CAS; async payment; refund/dispute; idempotencia ownerhez kötve |
| Kupon / pont | PARTIAL | checkout hold egy tranzakcióban; ajándékpont-lejárat cron; sourcing fail restore; refund pontadósság |
| Rendelés e-mail | COMPLETE | `order-email.ts` |
| Sourcing deal | COMPLETE | `Product.type=sourcing_deal` |
| Admin termék/rendelés | COMPLETE | `admin/dashboard/*` |
| Méret-SKU készlet változatonként | PARTIAL | `ShopProductVariant` + admin editor |
| Beszerzési ár / profit admin | PARTIAL | margin a variant adminban |
| CSV import/export | COMPLETE | `/api/admin/products/variants/*` |
| `/shop` útvonalak | MISSING | legacy `/termekek` |
| Shop e-mail logo | UNVERIFIED merge | PR #156 |

## AUCTION

| Funkció | Státusz | Hivatkozás |
|---------|---------|------------|
| Piactér / licit | PARTIAL | `/auction`, bidding engine |
| Megjelenítési pénznem (eredeti + tájékoztató) | COMPLETE | `AuctionMoneyLine`, `formatAuctionDualMoney` |
| Vevői/eladói dashboard | PARTIAL | `/profil/aukcio/*` |
| Panasz / értékelés | PARTIAL | `MarketplaceDispute`, `SellerRating` |
| Átvétel és eladói kifizetés | PARTIAL | szimulált kifizetés; `auction-receipt-payout.ts`. Éles utalás nincs |
| Stripe Connect separate transfer | PARTIAL | teszt transfer előkészítve, éles kulcs tiltva |

## SZÁLLÍTÁS (központi – fejlesztés alatt)

| Funkció | Státusz | Hivatkozás |
|---------|---------|------------|
| Webshop ingyenes küszöb (25 000 Ft HU) | COMPLETE | `src/lib/shipping/free-shipping-rules.ts`, kosár, pénztár; checkout a szállítási célországot használja |
| Admin ingyenes küszöb ország/futár | COMPLETE | `/admin/dashboard/shipping` |
| Futár interfész (FOXPOST, Packeta, GLS, MPL, DPD) | PARTIAL | szimulált adapter; `live` csak szerződés után |
| Központi UserAddress címjegyzék | MISSING | — |
| Lazy cím modal (checkout/licit/hirdetés) | MISSING | — |
| Aukció: shippingOptions a részletezőn | COMPLETE | `AuctionListingShippingSummary` |
| Aukció checkout szállítási cím | MISSING | `AuctionOrder` nincs cím mező |
| Összevont szállítás bundle cím/ready | PARTIAL | `AuctionShipmentBundle` séma, create/list API |
| Carrier címke / tracking DB | MISSING | admin belső QR label csak shop `Order` |
| Eladó–vásárló tranzakciós hub | MISSING | — |

Részletes gap lista: `docs/SZALLITAS_INGYENES_ES_INTEGRACIO_HU.md`, `docs/SHIPPING_GAP_MAP.md`.

## KÖZÖS

| Funkió | Státusz | Hivatkozás |
|---------|---------|------------|
| Regisztráció / login | PARTIAL | e-mail megerősítés session előtt; sessionVersion; vásárlói jelszó-visszaállítás; Google hijack: igazolatlan jelszó törlése |
| Google OAuth | PARTIAL | NextAuth; kijelentkezés POST signout, megerősítő oldal nélkül |
| Közös fiók shop+auction | PARTIAL | User van; auction nincs |
| i18n hu/en/de/ro | COMPLETE | `i18n/translations` |
| i18n sk | MISSING | spec 9. szakasz |
| `/account` | MISSING | `/profil` él |
| AI chat | PARTIAL | `api/chat`; ajándék/ajánlás valódi termékkártyákkal; együttérző „nem találok semmit” ajánlás; ajándék + szállítás kártyákkal és külön szállítási bekezdéssel; egy terméknév-ellenőrző (`chat-reply-product-guard`); beszélgetésmódban és név nélküli anyagkérdésnél nincs termékkártya; saját rendelésnél és a hol tart / hol jár / megjött / feladtátok / mi van a rendelésemmel kérdéseknél a chat nem nézi meg a rendelést, a Profil / Rendeléseim és a kapcsolat oldal a következő lépés; ajánláskor a szerver írja a bevezetőt, a listát és a kérdést; feladott rendelés lemondását a szerver nem tagadja; panasz (törött, sérült, hibás, reklamáció) előbb a bajt kérdezi, azonnali cserét nem ígér; ismeretlen országnál válságválasz nem a nyelvből választ számot; hiányzó konkrét terméknél megjelölt alternatíva; költség limit admin |
| Értesítések (auction) | MISSING | — |
| Next.js keretrendszer | COMPLETE | `next@15.5.31` Maintenance LTS; React 18; Next 16 nyitott (Sentry 8 / middleware) |