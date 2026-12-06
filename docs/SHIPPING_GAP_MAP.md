# Szállítás – jelenlegi állapot vs cél (audit összefoglaló)

Forrás: kódbázis audit + `bb85fe1` szállítási alapok. A cél a Vinted-szerű központi rendszer; ez a dokumentum a **még hátralévő** munkát listázza.

## Megvan

- Shop checkout cím (beágyazott `Order` mezők), flat szállítási díj, 25 000 Ft ingyenes szabály
- Kosár ingyenes szállítás progress + pénztár automatikus 0 Ft
- Admin belső szállítási címke + `printedAt` (nem futár API)
- Post-order cím szerkesztés (auth + email token)
- Aukció: `shippingOptions` JSON, eladói ingyenes szállítás checkbox, részletező megjelenítés
- Összevont szállítás bundle MVP (create/list)
- `CourierProvider` + 5 szolgáltató szimulált stub (BÉTA)

## Hiányzik (következő szakaszok)

1. **UserAddress** modell + CRUD API + közös címjegyzék (shop/outlet/auction)
2. **Lazy adatkitöltő** modal (első vásárlás/licit/hirdetés)
3. **AuctionOrder** szállítási cím / csomagpont / futár snapshot fizetés után
4. **Eladó–vásárló privát tranzakciós felület** (üzenet, címke, tracking, állapotgép)
5. **Shipment bundle** cím kitöltés + `ready`/`shipped` API és UI
6. **Valódi futár API** (FOXPOST piactéri elsődleges) – csak szerződés + `SHIPPING_*_MODE=live`
7. **Parcel + tracking** perzisztencia `Order` / aukció entitásokon
8. **Értesítések** szállítási állapotváltásra

## Extension pontok

- Cím: általánosítsd `checkout-customer.ts` → link `UserAddress` id + snapshot
- Futár: minta `src/lib/payment-provider.ts` factory → `getCourierProvider`
- Díj: `computeShippingFeeHuf` már csatorna/ország/futár aware; aukció listing szinten `sellerOffersFreeShipping`