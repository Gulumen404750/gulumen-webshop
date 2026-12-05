# Telepítési útmutató – Gulumen (shop + tervezett auction)

**Éles fokozatos telepítés (2026-12-05):** tulajdonosi engedélyezve. Auction **kód** deployolható, nyilvános aktiválás: `AUCTION_PUBLIC_ENABLED=true` (alapból **false** élesben).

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

## Tiltások

- Automatikus éles deploy agentből
- Éles Connect / live Stripe kulcs aktiválás jogi OK nélkül