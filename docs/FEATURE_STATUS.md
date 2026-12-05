# Funkcióállapot – Gulumen Shop & Auction

Státuszok: **COMPLETE** | **PARTIAL** | **MISSING** | **BROKEN** | **UNVERIFIED**  
Utolsó frissítés: 2026-12-05

## SHOP

| Funkció | Státusz | Hivatkozás |
|---------|---------|------------|
| Termékkatalógus | COMPLETE | `GET /api/products`, `/termekek` |
| Termékoldal / galéria / 3D | PARTIAL | `/termek/[slug]`, `ProductPageContent.tsx` |
| 3D anyag + szín kosár | UNVERIFIED E2E | `cart-line.ts`, `AHOL_TARTUNK_2026_02.md` |
| Kosár | COMPLETE | `CartContext`, `gulumen-cart` |
| Checkout + Stripe | PARTIAL | `api/checkout`, env-függő |
| Kupon / pont | PARTIAL | `coupon-checkout`, tesztek |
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
| Vevői/eladói dashboard | PARTIAL | `/profil/aukcio/*` |
| Panasz / értékelés | PARTIAL | `MarketplaceDispute`, `SellerRating` |
| Stripe Connect éles | MISSING | teszt Checkout előkészítve |

## KÖZÖS

| Funkió | Státusz | Hivatkozás |
|---------|---------|------------|
| Regisztráció / login | COMPLETE | `api/auth/*` |
| Google OAuth | PARTIAL | NextAuth |
| Közös fiók shop+auction | PARTIAL | User van; auction nincs |
| i18n hu/en/de/ro | COMPLETE | `i18n/translations` |
| i18n sk | MISSING | spec 9. szakasz |
| `/account` | MISSING | `/profil` él |
| AI chat | PARTIAL | `api/chat`, költség limit admin |
| Értesítések (auction) | MISSING | — |