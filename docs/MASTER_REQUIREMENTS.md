# Gulumen – master követelmények

Utolsó frissítés: 2026-12-05  
Forrás: tulajdonosi specifikáció + meglévő `gulumen-webshop` kódbázis.

## Vízió

**Egy weboldal, két értékesítési rendszer**, egységes Gulumen arculattal, **egy közös felhasználói fiókkal**.

## GULUMEN SHOP (követelmény)

| Terület | Követelmény |
|---------|-------------|
| Kínálat | Csak Gulumen saját fix áras termékei (3D nyomtatás, outlet ruházat/cipő/egyéb). |
| Működés | Hagyományos webshop: katalógus, méret/szín, kosár, checkout, rendelés. |
| Izoláció | Saját termékkatalógus szűrők, saját kosár, saját fizetési folyamat. |
| Útvonalak (cél) | `/shop`, `/shop/3d-printing`, `/shop/outlet` (+ meglévő `/termek/[slug]`, `/kosar`, `/fizetes` kompatibilitás). |

**Jelenlegi megvalósítás:** a shop nagy része **él** a repo-ban (`Product`, `Order`, checkout, admin). Útvonal- és szegmentálási refactor **2. szakasz** (lásd `DEVELOPMENT_ROADMAP.md`).

## GULUMEN AUCTION (követelmény)

| Terület | Követelmény |
|---------|-------------|
| Kínálat | Gulumen saját aukciók + magánszemély / vállalkozás által feltöltött aukciók. |
| Működés | Külön aukciós katalógus, licitálás, automatikus licit, eladói profilok. |
| Izoláció | **Külön** rendelési és fizetési rendszer; **nem** keveredhet a shop kosárral. |
| Útvonalak (cél) | `/auction`, `/auction/categories`, `/auction/create`, `/auction/my-bids`, `/auction/my-listings`. |

**Jelenlegi megvalósítás:** **MISSING** – nincs `Auction`, `Bid` modell, nincs licit API.

## Közös elemek (szándékosan megosztott)

- Felhasználói fiók: `User` (`prisma/schema.prisma`), `POST /api/auth/*`, `/profil` → cél `/account`.
- i18n: `src/i18n/translations/*.json`, `LocaleContext`.
- Design: közös layout, `Header`, `Footer`, brand assetek (`public/icon.png`).
- Admin: `/admin` (+ rejtett slug), RBAC operátorok (`AdminOperator`).

## Kötelező üzleti szabályok

1. **Kosár / fizetés szétválasztás:** shop kosár (`CartContext`, `gulumen-cart`) és aukciós „megnyert tétel” fizetése **soha** ne legyen egy checkout session.
2. **Készlet-ütközés:** ugyanazon fizikai készlet / SKU **nem** értékesíthető párhuzamosan fix áron és aktív aukción (ellenőrzés: `src/lib/inventory-channel-lock.ts` – 2. szakaszban bővítendő).
3. **Meglévő adatok:** éles DB törlés / felülírás tilos jóváhagyás nélkül.
4. **Éles deploy:** csak tulajdonosi jóváhagyás után.

## Technikai keretek (megtartandó)

- **Monolit Next.js 14** App Router – backend: `src/app/api/**`.
- **PostgreSQL + Prisma** – migrációk: `prisma/migrations/`.
- **Fizetés:** Stripe és alternatívák – `src/lib/stripe-provider.ts`, `src/app/api/checkout/route.ts`.
- **E-mail:** Resend – `src/lib/mail.ts`.
- **Hosting:** Railway – `docs/RAILWAY_DEPLOY.md`.

## Nem cél

- Új projekt / framework csere a shop helyett.
- Harmadik fél marketplace teljes másolása egy lépésben.
- Éles adat migrálása automata agent futásból.

## Kapcsolódó dokumentumok

- `docs/FEATURE_STATUS.md` – állapotkategóriák funkciónként.
- `docs/PROJECT_AUDIT.md` – fájl- és API-hivatkozások.
- `docs/ARCHITEKTURA_ELEMZES.md` – részletes architektúra (korábbi).