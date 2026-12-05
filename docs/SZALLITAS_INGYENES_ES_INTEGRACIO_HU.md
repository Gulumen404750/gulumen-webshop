# Gulumen – ingyenes szállítás megőrzése és szállítási alapok (2026-12-05)

## Ingyenes szállítás (WEBSHOP)

- **Megmaradt a 25 000 Ft feletti ingyenes szállítás** – alapértelmezett HU küszöb (`FREE_SHIPPING_THRESHOLD_HUF_DEFAULT`).
- **Kosár:** „Még {amount} és ingyenes a szállítás” (`cart.freeShippingProgress`) – a `computeCheckoutTotals` számítja.
- **Pénztár:** szállítási díj automatikusan **0 Ft**, ha a termékár (pontlevonás után) eléri a küszöböt – logika változatlan, forrás: `src/lib/shipping/`.
- **Admin:** `/admin/dashboard/shipping` – JSON szabályok: `shop` / `outlet` / `auction`, `byCountry`, `byCarrier`.

## OUTLET és AUCTION

- **Outlet:** saját `outlet` csatorna-szabályok (külön küszöb és díj).
- **Aukció – magánszemély:** a webshop ingyenes küszöb **nem** alkalmazódik automatikusan.
- **Eladói ingyenes szállítás:** `sellerOffersFreeShipping` a hirdetés `shippingOptions` JSON-jében (create wizard checkbox).

## Futárszolgálatok (előkészítés, BÉTA = szimulált)

| Szolgáltató | Env mód | Megjegyzés |
|-------------|---------|------------|
| FOXPOST | `SHIPPING_FOXPOST_MODE` | Elsődleges piactéri API vizsgálat – adapter + sandbox stub |
| Packeta | `SHIPPING_PACKETA_MODE` | Szimulált locker + label |
| GLS | `SHIPPING_GLS_MODE` | Szimulált |
| MPL | `SHIPPING_MPL_MODE` | Szimulált |
| **DPD** | `SHIPPING_DPD_MODE` | Új – ugyanaz az interfész |

API kulcsok: `SHIPPING_<CARRIER>_API_KEY` (szerveroldali env, soha a kliensben).

**Valódi feladás:** csak `mode=live` + szerződés + külön tulajdonosi jóváhagyás. Nyilvános béta: szimulált fizetés és szimulált csomag.

## Szerződések / API-hozzáférés (tulajdonosi lépések)

1. **FOXPOST** – piactéri / két fél közötti küldés szerződés + API kulcsok.
2. **Packeta (Zásilkovna)** – partneri szerződés + API.
3. **GLS** – MyGLS / business API szerződés.
4. **MPL** – Magyar Posta üzleti / MPL API szerződés.
5. **DPD** – DPD Hungary business integráció szerződés.

## Fennmaradó (következő szakasz)

- Központi **UserAddress** címjegyzék + lazy modal (checkout / licit / hirdetés).
- Eladó–vásárló tranzakciós hub + állapotgép + értesítések.
- Aukciós szállítási lépés bővítése (futár, méret, súly, AI javaslat).