# Jogi és megfelelési ellenőrzőlista (10/10)

**Fontos:** ez **nem jogi tanács**. Automatikus szabályzatszöveg **nem** minősül teljesítettnek. Minden sor: **szakértői review szükséges** (ügyvéd/adószakértő/platform compliance).

| Terület | Dokumentum / kód | Automatikus teljesítés? | Szakértői review |
|---------|------------------|-------------------------|------------------|
| GDPR | `RegistrationConsentFields`, marketing consent | Részleges technikai | **KÖTELEZŐ** |
| ÁSZF | `src/app/(static-info)/aszf` | Statikus oldal létezik | **KÖTELEZŐ** (marketplace klauzulák) |
| Adatkezelési tájékoztató | link regisztráción | UNVERIFIED tartalom | **KÖTELEZŐ** |
| Aukciós szabályzat | — | **HIÁNYZIK** | **KÖTELEZŐ** |
| Fogyasztóvédelem (EU/HU) | shop checkout szövegek | Csak shop | **KÖTELEZŐ** aukcióra |
| Magán vs üzleti eladó | — | **HIÁNYZIK** | **KÖTELEZŐ** |
| Eladói KYC | — | **HIÁNYZIK** | **KÖTELEZŐ** + PSP |
| DAC7 adatszolgáltatás | — | **HIÁNYZIK** | **KÖTELEZŐ** ha külső eladók |
| DSA (platform) | jelentés/moderáció | **HIÁNYZIK** | **KÖTELEZŐ** piactérhez |
| Termékbiztonság / GPSR | admin termék | Részleges shop | **KÖTELEZŐ** |
| Számlázás / ÁFA | rendelés adatok | Shop invoice mezők | **KÖTELEZŐ** marketplace |
| Panasz / viták | kapcsolat űrlap | Részleges | **KÖTELEZŐ** dispute flow |
| Elállás / visszák | `visszakuldes` | Shop | **KÖTELEZŐ** aukció nyertesre |
| Tiltott/hamis termék | admin moderáció | Nincs auction mod | **KÖTELEZŐ** |

## Marketplace-indítás előtti minimum (ügyvédi)

1. Felhasználási feltételek: háromféle szereplő (vevő, magán eladó, üzleti eladó).
2. Díj- és jutaléktranszparencia (vásárló + eladó).
3. Fizetőszolgáltató szerződés (Stripe Connect vagy e_UID).
4. Adózási modell magyar/eladó ország szerint.

## Agent állítása

**Nem** tekintjük teljesítettnek a jogi követelményeket e dokumentum létrehozásával.