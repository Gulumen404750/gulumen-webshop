# Gulumen – végső állapotjelentés (2026-12-05)

Tulajdonosi engedély: biztonságos webshop és vizuális javítások élesre; teljes aukció **csak staging QA + külön OK** után.

---

## 1. Mi készült el teljesen?

| Terület | Állapot |
|---------|---------|
| Shop / auction csatorna váltó (URL-alapú, kosár csak shop) | **Kész** – élesen is |
| Feature flag: `AUCTION_PUBLIC_ENABLED=false` → Coming Soon | **Kész** – élesen aktív |
| Prisma aukció modell + migrációk | **Kész** (migrate deploy startkor) |
| Licit motor (kézi + proxy), anti-sniping, lezárás cron | **Kész** (kód) |
| Képfeltöltés (Sharp/WebP, Bunny/local) | **Kész** (auth) |
| Értesítési központ (DB + UI + outbid/seller bid) | **Kész** |
| **DB készlet lock** `InventoryChannelLock` | **Kész** (új körben) |
| **Cron:** `ending_soon`, lezáráskor won/payment/sale | **Kész** (új körben) |
| Staging seed **32 aukció**, 4 eladó, 3 vevő fiók | **Kész** (script) |
| i18n aukció szövegek hu/en/de/ro | **Kész** (új körben) |
| Aukció fejléc: egy váltó sor, kevesebb zsúfoltság | **Kész** (új körben) |
| Semgrep CI konfig javítás | **Kész** (`p/typescript`, `p/nodejs`) |

---

## 2. Mi van élesen (www.gulumen.com)?

| Elem | Állapot |
|------|---------|
| `/shop`, outlet, checkout | **Működik** |
| Csatornaváltó a shopon | **Működik** |
| `/auction` nyilvános tartalom | **„Hamarosan indul”** (nem publikus aukció) |
| Aukció licit / fizetés élesen | **Nincs aktiválva** (szándékos) |
| Utolsó ismert deploy | `main` @ `d8093ed` + docs; **új körben** vizuális/biztonsági commit vár deploy-ra |

**Képernyők (éles, korábbi deploy):**  
`/opt/cursor/artifacts/prod-shop-1440.png`, `prod-shop-390.png`, `prod-auction-1440.png`, `prod-auction-390.png`

---

## 3. Mi működik staging környezetben (előkészítve)?

Railway service: **gulumen-webshop-staging** (`staging` ág, külön Postgres). Lépések:

1. `AUCTION_PUBLIC_ENABLED=true` (csak staging)
2. `prisma migrate deploy` (beleértve `InventoryChannelLock`)
3. `npm run seed:auction-staging` (`STAGING_AUCTION_SEED=1`)
4. Cron: `GET /api/cron/close-auctions`, `GET /api/cron/auction-notifications` (`CRON_SECRET`)

Teljes 30+ lépéses folyamat QA: `docs/STAGING_TEST_REPORT.md` (kitöltendő manuális/automatizált tesztkör után).

**Szabály:** Teszt adat és mesterséges licit **soha** ne kerüljön éles DB-be.

---

## 4. Mi hiányzik vagy BLOCKED?

| Funkció | Státusz |
|---------|---------|
| Nyilvános aukció élesen | **BLOCKED** – tulajdonosi OK + staging QA |
| Stripe Connect éles eladói kifizetés | **BLOCKED** – API kulcsok / Connect onboarding |
| Képalapú AI termékfelismerés | **BLOCKED** – vision API kulcs |
| Tömeges aukció feltöltés (CSV) | **MISSING** |
| Összevont szállítás több nyertes tételre | **MISSING** |
| Teljes admin pénzügyi dashboard | **PARTIAL** |
| Shop oldali checkout inventory lock | **PARTIAL** |
| 100k+ load teszt | **BLOCKED** staging infra |
| Backup visszaállítás **teszt** élesen | **UNVERIFIED** – Railway snapshot indítva, restore drill szükséges |

---

## 5. Szükséges hozzáférések (tulajdonos)

- **Staging Railway:** deploy + env (`AUCTION_PUBLIC_ENABLED=true`, saját `DATABASE_URL`)
- **CRON_SECRET** + külső cron / Railway Cron Job (aukció végpontok)
- **Stripe Connect** (teszt + éles) – ha fizetési kört végig akarjuk vinni stagingen
- **AI vision** szolgáltató kulcs (ha AI felismerés kell)
- **Bunny / CDN** (ha staging képek külső tárolóra mennek)
- Jóváhagyás: publikus aukció és valódi kifizetések élesítése

---

## 6. Biztonsági javítások / triázs

| Találat | Súlyosság | Teendő |
|---------|-----------|--------|
| Semgrep `--config auto` + `--metrics=off` | CI **hiba** (nem kód) | **Javítva** – explicit rulesets |
| `zod` GHSA (memória) | high | **Javítva** – `^4.6.6` |
| `@sentry/nextjs` → `@opentelemetry/*` transitive | moderate/high | **Nyitott** – Sentry major bump külön kör |
| `@gltf-transform/cli` (dev) | high | **Elfogadható dev kockázat** vagy frissítés |
| Cron végpontok | — | `assertCronAuthorized` / Bearer `CRON_SECRET` |
| Aukció API guard | — | Írás tiltva, ha `AUCTION_PUBLIC_ENABLED=false` |

Ellenőrzések **nem** lettek kikapcsolva a CI sikeréért.

---

## 7. Sikeres tesztek (helyi / CI)

| Parancs | Eredmény |
|---------|----------|
| `npm run test:ci` | **916** teszt PASS |
| `npm run typecheck` | PASS |
| `npm run build` | (deploy előtt futtatandó) |
| PR #175 E2E | PASS (korábbi körben) |

---

## 8. Az 11 eredeti szakasz – rövid összegzés

1. **Dokumentáció** – COMPLETE (checklist + policy)  
2. **Shop/auction szétválasztás** – COMPLETE éles részek; DB lock COMPLETE  
3. **Adatmodell** – COMPLETE migrációval  
4. **MVP backend** – PARTIAL (rate limit, webhook parity)  
5. **MVP UI** – PARTIAL élesen gated; stagingen tesztelhető  
6. **Auto licit** – PARTIAL (engine kész)  
7. **Eladó / moderáció** – PARTIAL  
8. **Rendelés / fizetés** – PARTIAL; éles pénz BLOCKED  
9. **Biztonság / CI** – PARTIAL (audit triázs folyamatban)  
10. **Élesítés** – Fokozatos deploy ENGEDÉLYEZVE; aukció publikus NEM  
11. **Folyamatos teljesítés** – Folyamatban (staging QA, hiányzó funkciók fent)

---

## 9. Következő lépések (agent / tulajdonos)

1. **Deploy** `main` @ **`3223e3a`** — ellenőrzés: `GET https://www.gulumen.com/api/build-info` → `commit` mező.  
2. **Staging service** (`gulumen-webshop-staging`): `staging` ág frissítve; `STAGING_DATABASE_CONFIRM=1` + seed + `AUCTION_PUBLIC_ENABLED=true`.  
3. DB integráció: `INTEGRATION_AUCTION_TEST=1` a staging Postgres URL-lel.  
4. Tulajdonosi döntés: publikus aukció élesen + Stripe Connect live.  
5. Backup **restore drill** külön Postgres klónon (lásd `docs/BACKUP.md`).

### 2026-12-05 kör – új funkciók (`3223e3a`)

| Elem | Állapot |
|------|---------|
| Tömeges feltöltés (CSV/API) | Kész |
| Összevont szállítás (bundle) | Kész |
| Hirdetés fordítás cache | Kész (DEEPL/OPENAI kulcs kell) |
| AI vision infra | Kész (AUCTION_VISION_* kulcs kell) |
| Seed guard (nincs prod bypass) | Kész |
| Admin pénzügyi összesítő | Kész |
| `staging` git ág | Push-olva |