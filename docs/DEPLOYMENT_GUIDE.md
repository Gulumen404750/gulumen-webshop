# Telepítési útmutató – Gulumen (shop + tervezett auction)

**Automatikus éles telepítés (2026-12-05):** tulajdonosi **állandó** engedély – kész, tesztelt, biztonságos változások folyamatosan `main` → Railway. Külön deploy OK **nem** kell minden frissítéshez.

**Aukció nyilvános béta:** `AUCTION_PUBLIC_BETA=true` – teljes piactér (Coming Soon nélkül), szimulált aukciós fizetés only. Valódi aukciós fizetés: `AUCTION_LIVE_PAYMENTS=true` (külön OK).

## Jelenlegi stack

- **App:** Next.js 14 on Railway (`docs/RAILWAY_DEPLOY.md`)
- **DB:** PostgreSQL (`DATABASE_URL`)
- **Opcionális:** Upstash Redis, Resend, Stripe, Sentry, OpenAI

## Környezetek

| Környezet | Cél |
|-----------|-----|
| Local | `npm run dev`, Prisma migrate dev |
| Staging | Railway külön service – **kötelező** marketplace előtt |
| Production | `www.gulumen.com` |

## Deploy lépések (shop – meglévő)

1. `prisma migrate deploy` (CI vagy release hook)
2. Env: `docs/PRODUCTION-CHECKLIST.md`, `docs/ENV.md`
3. Health: `/api/health/live`, `/api/health/ready`
4. **Ne** merge production nélkül zöld CI + staging QA

## Marketplace fizetés – integrációs terv (7. szakasz, NINCS éles)

**Ajánlott:** [Stripe Connect](https://stripe.com/connect) marketplace modell

- **Standard / Express** connected accounts eladóknak (HU/EU eligibility **ellenőrizendő** Stripe dokumentációval).
- Vásárló fizet a platformon; eladói kifizetés **PSP-n keresztül**, nem saját bankszámlán „letét”.
- Webhook: `account.updated`, `payment_intent.succeeded`, `charge.refunded`.
- **Teszt:** csak `sk_test_` / Connect test accounts.

### Jutalék konfiguráció (kód helyett DB/Setting)

Tervezett kulcsok (`Setting` tábla vagy `MarketplaceFeeConfig` JSON):

- `fee.seller_percent` (default **5**)
- `fee.buyer_percent` (default **0**)
- `fee.promo_free_until` (opcionális időszak)
- Kategória-specifikus override

**Jelenleg:** nincs marketplace fee API – csak shop checkout.

## Auction motor deploy (ha készen áll)

1. Migráció: `AuctionListing`, `AuctionBid`, stb.
2. Cron/worker: `api/cron/close-auctions` (lezárás, anti-sniping)
3. Külön rate limit licit endpointon
4. Realtime: SSE vagy polling (WebSocket később)

## Backup

`docs/BACKUP.md` – restore drill **évente** stagingen.

## Feature flag élesben (Railway Variables)

| Változó | Alapérték (prod) | Jelentés |
|---------|------------------|----------|
| `AUCTION_PUBLIC_BETA` | `false` → **éles béta: true** | Nyilvános béta piactér + szimulált fizetés |
| `AUCTION_PUBLIC_ENABLED` | `false` | Teljes nyilvános aukció (éles fizetéssel, béta nélkül) |
| `AUCTION_LIVE_PAYMENTS` | `false` | Valódi Stripe aukciós checkout |
| `AUCTION_BETA_RESET_CONFIRM_PHRASE` | (titok) | Admin béta tesztadat törlés megerősítés |
| `SHOP_CHANNEL_SWITCHER_ENABLED` | `true` | WEBSHOP/AUKCIÓ váltó |

## Deploy ellenőrzőlista

1. CI: Unit/Lint/Typecheck + E2E zöld (npm audit/Semgrep külön triage)
2. `npm run build` lokálisan
3. Postgres backup (`Railway` → Postgres → backup)
4. `main` push → `gulumen-webshop` auto-deploy
5. Smoke: https://www.gulumen.com/shop , https://www.gulumen.com/auction , `/api/build-info`
6. Ha `AUCTION_PUBLIC_BETA=true`: béta sáv, outlet, szimulált fizetés, admin BÉTA kezelés

## Tiltások

- Éles Connect / live Stripe kifizetés jogi OK nélkül
- Demo seed / hamis aukció adat éles DB-n