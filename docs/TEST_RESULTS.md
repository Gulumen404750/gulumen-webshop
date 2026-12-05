# Teszteredmények – végső audit (2026-12-05)

Környezet: Cloud Agent VM, `npm ci` után.

## Automatizált unit / integráció (Vitest)

| Parancs | Eredmény |
|---------|----------|
| `npm run typecheck` | **PASS** |
| `npm run test:ci` | **FAIL** – 2 teszt / 1 fájl |

```
Test Files  1 failed | 175 passed (176)
Tests       2 failed | 892 passed (894)
```

### Sikertelen tesztek

| Fájl | Ok |
|------|-----|
| `src/app/fizetes/page.payment-methods.wiring.test.ts` | Elavult string-assert: `errorStripeSession`, `if (!hasCouponExtra) return` – a checkout `checkoutErrorI18nKey` / `hasBlockingCouponExtra` mintát használ. |

**Shop regresszió?** Nem – a checkout viselkedés változott, a **wiring teszt** elavult.

## Playwright E2E

| Spec | Eredmény (2026-12-05) |
|------|------------------------|
| `e2e/auction-shop-channels.spec.ts` | **3/3 PASS** (shop, auction, create) |
| `e2e/auth.spec.ts` | Nem futott ebben a körben |
| `e2e/cart.spec.ts` | Nem futott ebben a körben |
| `e2e/checkout.spec.ts` | Nem futott ebben a körben |

**Ajánlás:** staging-en `npm run test:e2e:ci` teljes futtatás deploy előtt.

## Marketplace / auction – kötelező, de hiányzó tesztek

A 5. szakasz specifikációja szerint (még **nincs implementáció**, tesztek sem):

- Egyszerű kézi licit
- Proxy max licit, két robot, azonos max, concurrency
- Anti-sniping / hosszabbítás
- Minimális ár, lezárás, idempotencia, lejárt aukció

Státusz: **NOT RUN / N/A**.

## Terheléses teszt

| Teszt | Státusz |
|-------|---------|
| 100 / 1k / 10k / 100k felhasználó | **Nem futott** |
| Párhuzamos licitálók | **N/A** (nincs motor) |

## Manuális E2E checklist (shop – javasolt staging)

- [ ] Regisztráció → session cookie
- [ ] 3D termék: anyag + szín → kosár → fizetés oldal sor megjelenik
- [ ] Kupon + pont kizárás (wiring logika)
- [ ] Stripe test mode fizetés → webhook → rendelés e-mail (Resend sandbox)
- [ ] Admin: termék szerkesztés, rendelés export

Minden pipa nélkül: **UNVERIFIED** marad az éles üzemi bizonyítás.