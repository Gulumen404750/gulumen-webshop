# Projekt technikai audit (összefoglaló)

Részletes korábbi audit: `docs/TELJES_RENDSZER_AUDIT.md`, `docs/ARCHITEKTURA_ELEMZES.md`.  
Végső állapot: `docs/FINAL_AUDIT.md` (2026-12-05).

## Stack

- Next.js 15.5 App Router, TypeScript, Tailwind
- PostgreSQL + Prisma (`prisma/schema.prisma`, ~60 migráció)
- API: `src/app/api/**` (~113 route handler)
- Teszt: Vitest (~176 fájl), Playwright `e2e/`

## Shop – kulcs fájlok

| Terület | Útvonal |
|---------|---------|
| Termék adat | `src/lib/data.ts`, `Product` modell |
| Kosár | `src/context/CartContext.tsx`, `src/lib/cart-storage.ts` |
| Checkout | `src/app/api/checkout/route.ts`, `src/lib/checkout.ts` |
| Fizetés UI | `src/app/fizetes/page.tsx` |
| Rendelés | `src/lib/orders.ts`, `src/lib/order-email.ts` |
| Készlet | `src/lib/inventory.ts` |
| Admin | `src/app/admin/dashboard/*`, `src/lib/admin-auth.ts` |

## Auction

**Nincs** `Auction*` modell a `schema.prisma`-ban. **Nincs** `src/app/auction/`.

## Auth

- `src/lib/auth.ts`, `User` modell
- Admin külön: `Admin`, `AdminOperator`, middleware

## Hiányzó (spec vs kód)

- Marketplace fee config, Connect payout
- `inventory-channel-lock`
- Account szerepkörök (eladó, moderátor)
- Méretváltozatos készlet + költség/profit
- Proxy bidding engine