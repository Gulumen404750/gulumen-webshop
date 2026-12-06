# QA labor – #206 kétfiókos élő licit (újrahasználható)

**Cél:** Ugyanaz a kód/build mint `main`, **külön** Postgres (`gulumen_qa_lab`), teszt e-mailek (`@qa-live-bid.lab`), fizetés/e-mail kikapcsolva, `【TESZT】` jelölésű hirdetés.

**Éles rendszert nem érinti.**

## Előfeltétel

- PostgreSQL lokálisan (vagy staging Postgres `STAGING_DATABASE_CONFIRM=1` + staging URL).
- Node 20+, `npm ci`.

## Első indítás (lokális Postgres)

```bash
# Egyszer: DB + user (példa)
sudo -u postgres psql -c "CREATE DATABASE gulumen_qa_lab;"
sudo -u postgres psql -c "CREATE USER gulumen_qa WITH PASSWORD '…';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE gulumen_qa_lab TO gulumen_qa;"

cp .env.qa-lab.example .env.qa-lab
export $(grep -v '^#' .env.qa-lab | xargs)

# Üres DB: db push (a migrate sorrend miatt migrate deploy nem mindig megy tiszta DB-n)
npx prisma db push
npm run qa:live-bid-lab:reset

# Production build ellenőrzés (CI-szerű)
npm run build

# HTTP labor szerver (127.0.0.1-en a next start gyakran HTTPS 308-at ad):
npx next dev -p 3010 -H 127.0.0.1
```

Másik terminálban:

```bash
export PLAYWRIGHT_BASE_URL=http://127.0.0.1:3010
export $(grep -v '^#' .env.qa-lab | xargs)
npx playwright test e2e/auction-live-two-account.spec.ts
```

## Tesztadat visszaállítása

```bash
export $(grep -v '^#' .env.qa-lab | xargs)
npm run qa:live-bid-lab:reset
```

Ez törli a labor felhasználókat és hirdetéseiket, majd újra létrehozza:

| Szerep | E-mail | Jelszó |
|--------|--------|--------|
| Eladó | `qa-lab-seller@qa-live-bid.lab` | `TestPassword123!` |
| Vevő A | `qa-lab-buyer-a@qa-live-bid.lab` | ugyanaz |
| Vevő B | `qa-lab-buyer-b@qa-live-bid.lab` | ugyanaz |

Állapot: `qa-live-bid-lab/state.json` (`listingId`, URL).

## Éleshez képest eltérés

| Terület | QA labor | Éles |
|---------|----------|------|
| Build | `npm run build` + `npm start` lokálisan | Railway `346430b…` |
| DB | `gulumen_qa_lab` | Éles Postgres |
| Bunny feltöltés | Nincs kulcs → upload 503 ha próbálod | `bunnyStorageConfigured` állapot szerint |
| Fizetés | Szimulált / ki | Stripe éles |
| E-mail | `RESEND_API_KEY` üres | Éles küldés |
| CDN képek | Statikus `/img/…` | Bunny CDN |
| Geo / FX | Ugyanaz a kód; Frankfurter a szerverről | Ugyanaz |

## Guard

`ALLOW_QA_LIVE_BID_LAB=1` + `assertQaLiveBidLabDatabase()` – tilt éles `gulumen.com` URL-t és nem jelölt Railway DB-t.