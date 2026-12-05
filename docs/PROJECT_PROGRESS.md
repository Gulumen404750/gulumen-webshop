# Projekt előrehaladás

**Aktuális szakasz:** 10/10 – végső audit (dokumentáció)  
**Dátum:** 2026-12-05  
**Ág:** `cursor/shop-auction-routes-956c` (docs + policy; shop/auction kód 2–9 **nem** implementálva)

## Szakaszok összefoglaló

| # | Szakasz | Állapot |
|---|---------|---------|
| 1 | Audit + docs + Cursor policy | **PARTIAL** – policy + rész docs |
| 2 | Shop/Auction útvonalak | **NOT STARTED** |
| 3 | Shop termék/változat/profit | **NOT STARTED** |
| 4 | Auction piactér | **NOT STARTED** |
| 5 | Licit motor | **NOT STARTED** |
| 6 | Account szerepkörök | **NOT STARTED** |
| 7 | Marketplace fizetés | **NOT STARTED** (terv: `DEPLOYMENT_GUIDE.md`) |
| 8 | Admin center bővítés | **NOT STARTED** |
| 9 | AI / automatizálás bővítés | **NOT STARTED** |
| 10 | Végső audit | **DONE** (ez a dokumentumcsomag) |

## Git

```
## cursor/shop-auction-routes-956c
?? .cursor/
?? AGENTS.md
?? docs/* (audit csomag)
```

## CI (main / agent VM)

- `typecheck`: PASS
- `test:ci`: 892 pass, **2 fail** (wiring test)

## Következő tulajdonosi döntés

1. Prioritás: 2 → 5 szakasz implementáció **vagy** csak shop stabilizálás?
2. Zárt béta scope: shop-only vs teljes marketplace?
3. Jogi + Stripe Connect onboarding külső szakértőkkel.

**Agent megáll** – várja a következő utasítást.