# Adminisztrátori útmutató (jelenlegi shop admin)

## Belépés

- Rejtett URL: `ADMIN_URL_SLUG` → `https://<domain>/<slug>/login`
- Gyári admin: API kulcs + TOTP 2FA (`docs/ADMIN-BIZTONSAGI-SZABALYZAT.md`)
- Operátorok: `AdminOperator` szerepkörök (viewer / catalog / support)

## Fő modulok

| Menü | Funkció |
|------|---------|
| Termékek | CRUD, képek, 3D modell, sourcing deal időzítés |
| Rendelések | státusz, címke, export, sourcing capture |
| Kuponok | admin kuponok, gamification |
| Felhasználók | lista, marketing, PII (jogosultság) |
| Elhagyott kosarak | emlékeztető / ajánlat e-mail |
| Gamification | pontok, NFC ajándék |
| Beállítások | 2FA, staff, chat, deal popup |

## Marketplace admin (tervezett – 8. szakasz)

**Még nincs** külön dashboard:

- Három pénzügyi sáv (saját shop / saját aukció / jutalék)
- Eladó jóváhagyás, hirdetés moderáció
- Jutalék % Setting-ből (ne hardcode)
- Aukció felfüggesztés (audit log kötelező)

## Audit

- `AdminAction` tábla – érzékeny műveletek naplózása
- **Tilos** licitár / licittörténet csendes módosítása (követelmény – implementáció aukcióval)

## Export

- Rendelések CSV: admin orders export API
- Marketplace pénzügyi export: **HIÁNYZIK**

## Mobil

Admin UI reszponzív, de komplex táblák asztali gépen kényelmesebbek.