# Aukció – gyanús duplikált hirdetések (éles, 2026-12-06)

Automatikus törlés **nem** történt. Külön azonosítók, azonos cím – valószínű dupla közzététel / dupla kattintás.

| Cím | Listing ID-k | Megjegyzés |
|-----|--------------|------------|
| Lakás | `cmxbj711w001xp74ejl4buel0`, `cmxbj73yt002ap74eivjxl9zk` | 0 licit, 1000 Ft kikiáltás; ~4 mp különbség a `createdAt` szerint (feltöltési időbélyegek). |

Javítás: közzététel `Idempotency-Key` + wizard lock; főoldal ID-alapú dedup + „Legtöbb licit” csak `minBidCount ≥ 1`.