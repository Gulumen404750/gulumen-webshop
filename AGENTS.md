# Gulumen – útmutató AI/fejlesztő ügynököknek

Ez a repo a **GULUMEN SHOP** (Next.js 14, Prisma, PostgreSQL). A **GULUMEN AUCTION** még nincs implementálva.

## Első lépések minden munkamenetben

1. Olvasd: `.cursor/rules/gulumen-development-policy.mdc`
2. Olvasd: `docs/PROJECT_PROGRESS.md`, `docs/FEATURE_STATUS.md`, `docs/DEVELOPMENT_ROADMAP.md`
3. Ellenőrizd: `git status`, aktív ág, nyitott PR-ek

## Stack (tartsd meg)

- **Frontend:** Next.js App Router, React, Tailwind
- **Backend:** `src/app/api/*` route handlers
- **DB:** PostgreSQL + Prisma (`prisma/schema.prisma`)
- **Fizetés:** Stripe (+ PayPal, Klarna, Apple/Google Pay – konfigurációfüggő)
- **E-mail:** Resend (`src/lib/mail.ts`)
- **Hosting:** Railway (lásd `docs/RAILWAY_DEPLOY.md`)

## Tilos

- Új projekt scaffold / meglévő shop felülírása
- Éles DB írás törléssel vagy migráció deploy jóváhagyás nélkül
- Titkok commitolása
- Automatikus éles telepítés / merge `main` nélkül tulajdonosi OK

## Dokumentáció index

| Fájl | Tartalom |
|------|----------|
| `docs/MASTER_REQUIREMENTS.md` | Üzleti és technikai követelmények |
| `docs/FEATURE_STATUS.md` | Funkciók állapota |
| `docs/DEVELOPMENT_ROADMAP.md` | Fejlesztési sorrend |
| `docs/PROJECT_PROGRESS.md` | Aktuális szakasz, Git, CI |
| `docs/PROJECT_AUDIT.md` | Részletes technikai audit |
| `docs/CHANGELOG.md` | Változások naplója |

Meglévő részletes doksik: `docs/ARCHITEKTURA_ELEMZES.md`, `docs/TELJES_RENDSZER_AUDIT.md`, `docs/BIZTONSAGI-AUDIT.md`.