# Biztonsági jelentés – végső audit (2026-12-05)

**Nem** penetrációs teszt. Összegzés: meglévő auditok + kódszintű ellenőrzés.

## Már dokumentált kockázatok

Forrás: `docs/BIZTONSAGI-AUDIT.md`, `docs/TELJES_RENDSZER_AUDIT.md`, `docs/TECHNIKAI_BIZTONSAGI_AUDIT.md`.

| Súly | Téma | Státusz |
|------|------|---------|
| P1 | Webhook / admin kulcs hiányában viselkedés | Részben javítva; env kötelező élesben |
| P1 | PaymentTransaction storage | Postgres modell létezik; multi-instance ellenőrizendő |
| P2 | Redis hiánya → rate limit példányonként | `redis: skipped` readiness-ben |
| P2 | CSP `unsafe-inline` | Admin/nonce részben |

## Auth és jogosultság

| Elem | Megvalósítás |
|------|----------------|
| Vásárló session | JWT httpOnly `gulumen-session` – `src/lib/auth.ts` |
| Google OAuth | NextAuth – `src/app/api/auth/[...nextauth]/route.ts` |
| Admin | Külön JWT, 2FA TOTP, RBAC operátor – `admin-rbac.ts`, middleware IP |
| Marketplace eladói szerepek | **HIÁNYZIK** – nincs `seller` / `auction:bid` permission réteg |

**Követelmény:** minden aukciós művelet szerveroldali jogosultság – **még nincs API**.

## Aukció-specifikus (tervezett, nincs kód)

- Licit auditnapló immutability
- Max licit titoktartás
- Önlicit tiltás
- Idempotency-Key licit POST-on
- Rate limit licit endpointon
- Gyanús összejátszás (heurisztika) – **csak spec**

## Adatvédelem

- PII: admin PII jogosultság (`customers:pii`)
- Chat: IP hash – `ChatLog.ipHash`
- **Ne** küldj felesleges PII-t külső AI-nak – `docs/AI_INTEGRACIO_STATUSZ.md`

## Ajánlások éles marketplace előtt

1. Upstash Redis élesben.
2. Aukció licit: csak `SELECT … FOR UPDATE` / soros tranzakció.
3. Stripe Connect (nem házi escrow) – `DEPLOYMENT_GUIDE.md`.
4. Rendszeres `npm audit` + Semgrep CI (jelenleg piros lehet).
5. Backup/restore drill – `docs/BACKUP.md`.

## Éles aktiválás

**Tilos** automatikus éles marketplace indítás ebből az auditból.