# Gulumen – fejlesztési ütemterv (1/10)

Utolsó frissítés: 2026-12-05

Minden szakasz végén: dokumentáció frissítés, tesztek, **megállás** – tulajdonosi utasítás a következő szakaszra.

```mermaid
flowchart LR
  S1[1 Audit és docs]
  S2[2 Shop/Auction útvonalak]
  S3[3 Aukció adatmodell]
  S4[4 Aukció backend]
  S5[5 Aukció UI]
  S6[6 Auto-bid]
  S7[7 Eladók]
  S8[8 Aukció fizetés]
  S9[9 CI és biztonság]
  S10[10 Éles prep]
  S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10
```

## Szakasz 1 – Projektátvilágítás és dokumentáció

| Cél | Kimenet |
|-----|---------|
| Technikai és funkcionális állapot | `docs/PROJECT_AUDIT.md`, `docs/FEATURE_STATUS.md` |
| Állandó szabályzat | `.cursor/rules/gulumen-development-policy.mdc`, `AGENTS.md` |
| Követelmények | `docs/MASTER_REQUIREMENTS.md` |

**Függőség:** nincs.  
**Státusz:** folyamatban / részben kész (2026-12-05).

## Szakasz 2 – SHOP / AUCTION elkülönítés (információs architektúra)

| Cél | Kimenet |
|-----|---------|
| Főoldal: egyértelmű belépő Shop + Auction | `src/app/page.tsx` / `HomePageClient` |
| Shop útvonalak | `/shop`, `/shop/3d-printing`, `/shop/outlet` |
| Auction stub útvonalak | `/auction/*` (katalógus placeholder) |
| Közös fiók | `/account` → profil összekötés |
| Legacy redirect | `/termekek` → `/shop` (kompatibilitás) |
| Készlet-ütközés lib | `src/lib/inventory-channel-lock.ts` |
| Channel navigáció | `ShopChannelNav`, `AuctionChannelNav` |

**Függőség:** szakasz 1 docs.  
**Nem tartalmaz:** teljes aukció motor, DB migráció aukció táblákhoz.

## Szakasz 3 – Aukció adatmodell és API terv

- Prisma: `AuctionListing`, `AuctionBid`, `AuctionAutoBid`, `SellerProfile` (vázlat).
- Migráció **staging + tulajdonosi OK** után.
- OpenAPI-szerű route lista `docs/`.

**Függőség:** szakasz 2 útvonalak.

## Szakasz 4 – Aukció MVP backend

- CRUD listing (moderációval), place bid, lezárás, idempotencia.
- Webhook / outbox minta (mint `PointEvent`).

**Függőség:** szakasz 3 migráció.

## Szakasz 5 – Aukció MVP UI

- Katalógus, részlet, licit űrlap, állapot.

**Függőség:** szakasz 4 API.

## Szakasz 6 – Automatikus licitáló

- Max limit, increment szabályok, race-safe tranzakciók.

**Függőség:** szakasz 4–5.

## Szakasz 7 – Eladói profilok és moderáció

- KYC-lite, admin jóváhagyás, report flow.

**Függőség:** szakasz 5.

## Szakasz 8 – Aukciós rendelés és fizetés

- Külön `AuctionOrder` / checkout; shop `Order` érintetlen.

**Függőség:** szakasz 4, 6.

## Szakasz 9 – Biztonság, CI, teljesítmény

- CI zöld (`Unit / Lint / Typecheck`), ismert wiring tesztek szinkron.
- Redis opcionális, webhook hardening (lásd `docs/TELJES_RENDSZER_AUDIT.md`).

**Függőség:** párhuzamosan is, de merge előtt kötelező.

## Szakasz 10 – Élesítés előkészítés

- `docs/PRODUCTION-CHECKLIST.md`, staging Railway, tulajdonosi sign-off.

**Függőség:** szakasz 8–9.

## Párhuzamosan megőrzendő (minden szakaszban)

- Shop regresszió: `npm run test:ci`, `npm run typecheck`.
- Ne törölj működő shop funkciót; legacy URL-ek redirectdel éljenek tovább.