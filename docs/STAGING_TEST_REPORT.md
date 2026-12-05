# Staging aukció – teljes folyamat tesztjelentés

**Környezet:** Railway `gulumen-webshop-staging`  
**Előfeltétel:** `AUCTION_PUBLIC_ENABLED=true`, `STAGING_AUCTION_SEED=1`, külön Postgres  
**Utolsó frissítés:** 2026-12-05 (sablon – kitöltendő QA kör után)

| Lépés | Státusz | Megjegyzés |
|-------|---------|------------|
| Regisztráció | ☐ | |
| Eladói profil | ☐ | 4 staging eladó seed-ből |
| Termékfotó feltöltés | ☐ | Wizard + `/api/me/auction/upload` |
| Aukció közzététel | ☐ | |
| Kézi licit | ☐ | |
| Max. automatikus licit | ☐ | |
| Egyidejű licit | ☐ | |
| Túllicitálás értesítés | ☐ | `outbid` |
| Időhosszabbítás (anti-sniping) | ☐ | |
| Automatikus lezárás | ☐ | cron `close-auctions` |
| Nyertes | ☐ | `won` + order |
| Tesztfizetés | ☐ | Stripe test mode |
| Eladói jutalék | ☐ | fee config |
| Eladói kifizetés | ☐ | Connect test – BLOCKED ha nincs kulcs |
| Szállítás | ☐ | |
| Értékelés | ☐ | |
| Panasz | ☐ | dispute |
| Visszatérítés | ☐ | |

**Seed:** `npm run seed:auction-staging` → 32 tétel (cipő férfi/női/gyerek, ruházat, elektronika, háztartás, szerszám, 3D).