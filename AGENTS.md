# Gulumen – útmutató AI/fejlesztő ügynököknek

Ez a repo a **GULUMEN SHOP** + **GULUMEN AUCTION** (Next.js 14, Prisma, PostgreSQL) egy weboldalon, **két elkülönített értékesítési csatornával**. Kötelező felületváltó: `docs/CHANNEL_SWITCHER_REQUIREMENTS.md`.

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
- Éles adat törlése tulajdonosi backup/jóváhagyás nélkül (kivéve dokumentált béta tesztadat purge)

## Automatikus éles telepítés (2026-12-05 – állandó)

Tulajdonosi engedély: **kész, tesztelt, biztonságos** változások folyamatosan `main` → Railway → `gulumen.com`. Ne kérj külön deploy OK-t minden commitnál.

Workflow: fejlesztés → teszt → commit → merge `main` → push → deploy ellenőrzés → rövid **magyar** élesítési jelentés → következő feladat.

**Aukció nyilvános béta:** `AUCTION_PUBLIC_BETA=true` – teljes piactér, nincs valódi aukciós fizetés (szimulált only). Valódi aukciós/kripto kifizetés: külön jóváhagyás.

## Dokumentáció index

| Fájl | Tartalom |
|------|----------|
| `docs/MASTER_REQUIREMENTS.md` | Üzleti és technikai követelmények |
| `docs/CHANNEL_SWITCHER_REQUIREMENTS.md` | WEBSHOP / AUKCIÓ állandó váltó (kötelező UX) |
| `docs/VISUAL_CHANNEL_SEPARATION.md` | Shop vs auction chrome, fejléc/lábléc |
| `docs/PREMIUM_UI_UX_REQUIREMENTS.md` | Prémium UI/UX finomítás, képfeltöltés, értesítések |
| `docs/FEATURE_STATUS.md` | Funkciók állapota |
| `docs/DEVELOPMENT_ROADMAP.md` | Fejlesztési sorrend |
| `docs/PROJECT_PROGRESS.md` | Aktuális szakasz, Git, CI |
| `docs/PROJECT_AUDIT.md` | Részletes technikai audit |
| `docs/CHANGELOG.md` | Változások naplója |

Meglévő részletes doksik: `docs/ARCHITEKTURA_ELEMZES.md`, `docs/TELJES_RENDSZER_AUDIT.md`, `docs/BIZTONSAGI-AUDIT.md`.