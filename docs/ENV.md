# Környezeti változók (env)

## Kötelező / fontos

### DATABASE_URL
- **Típus:** `postgresql://...` vagy (Prisma Accelerate / local) `prisma+postgres://...`
- **Ellenőrzés:** `isDbConfigured()` csak azt nézi, hogy a string meg van-e adva és nem üres (`src/lib/prisma.ts`). Nem teszteli a kapcsolatot.
- **Ha nincs megadva:** Regisztráció/login 503; rendelések/ordersCount JSON fallback (`data/orders.json`). A `/beszerzesre-rendelheto` és termékoldal nem dob, DB hiba esetén JSON-ra esik vissza.

Példák:
```bash
# Közvetlen Postgres (Supabase, Neon, Railway)
DATABASE_URL="postgresql://user:password@host:5432/dbname?sslmode=require"

# Prisma Accelerate (prisma://)
# Prisma lokál (prisma+postgres://...) – csak ha prisma dev fut
```

**postgresql:// vs prisma+postgres:// (Prisma Accelerate):**
- **postgresql://** – közvetlen Postgres kapcsolat (Supabase, Neon, Railway, lokál Postgres). Az app egyből a DB-hez beszél. Migráció: `npx prisma migrate deploy`.
- **prisma+postgres://** (vagy **prisma://**) – Prisma Data Proxy / Accelerate: a kérés egy Prisma szolgáltatáson megy át, ami a Postgres-hez kapcsolódik. Hasznos felhőben (connection pooling, cache). Lokálban csak akkor működik, ha a Prisma dev/proxy fut. Migrációkhoz általában **DIRECT_URL** kell (közvetlen postgresql://).

**Local dev – mit csinálj:**
- **DB nélkül:** Ne állíts be `DATABASE_URL`-t (vagy töröld). Az app JSON fallbackot használ (`data/orders.json`), a `/beszerzesre-rendelheto` és a termékoldal betölt, ordersCount a JSON-ból jön.
- **DB-vel:** Állíts be érvényes `postgresql://...`-t, futtasd a migrációt: `npx prisma generate`, majd `npx prisma migrate deploy` (vagy `migrate dev`). Ekkor a rendelések és az ordersCount a DB-ből jönnek.

### DIRECT_URL (opcionális)
- **Ha Prisma Accelerate-ot használsz** (`prisma://`), a migrációkhoz kell közvetlen Postgres URL. A `schema.prisma`-ban add hozzá: `directUrl = env("DIRECT_URL")`, és az `.env`-ben: `DIRECT_URL="postgresql://..."`.
- Jelenlegi `schema.prisma` csak `url = env("DATABASE_URL")` – DIRECT_URL nincs benne.

### JWT_SECRET
- **Auth:** session cookie HMAC aláíráshoz (HS256). Legalább 16 karakter. Pl. `openssl rand -hex 32`.
- Ha nincs: `getSession()` null, register/login 503 ha nincs DB sem.
- **Admin JWT:** az aláírás **csak** a `JWT_SECRET` (vagy `NEXTAUTH_SECRET`) – a `JWT_SECRET` csere minden admin sessiont kiléptet, mert az HMAC nem stimmel.
- Az `ADMIN_API_KEY` **nem** írja alá a JWT-t. A süti `ak` (csak API kulcs) és `sv` (`JWT_SECRET` + `ADMIN_API_KEY`) claimjeit a verify ellenőrzi, ezért az **`ADMIN_API_KEY` csere is azonnal érvényteleníti** a már kiadott admin JWT-ket, JWT_SECRET csere nélkül.

### ADMIN_API_KEY
- Admin belépés (login mező + opcionális `x-admin-key` header).
- Kulcscsere menete: Beállítások → „Következő belépéshez új kulcs kell” (`mustChangeKey`) → új érték a Railway / env Variables-ben → belépés az **új** kulccsal. A régi JWT sütik az `ak`/`sv` claim miatt azonnal érvénytelenek.
- Periodikus kényszer: `ADMIN_KEY_MAX_AGE_DAYS` (alap **90**; **0** = kikapcsolva). Az óra az első rögzített fingerprinttől (`keyConfirmedAt`) megy, nem minden belépéstől. A nyers kulcs nem kerül DB-be, csak SHA-256 fingerprint.

### ADMIN_KEY_MAX_AGE_DAYS (opcionális)
- Admin API kulcs max életkora napokban. Alap: `90`. `0` = nincs lejárat. Érvénytelen érték → 90.

---

## DB kapcsolat tesztelése

1. **Env ellenőrzés:**  
   `DATABASE_URL` be van állítva? (Ha nincs, az app JSON módban van, nem próbál Prisma-t.)

2. **Prisma generate:**  
   `npx prisma generate`

3. **Migráció (közvetlen Postgres esetén):**  
   `npx prisma migrate deploy`  
   (Prisma Accelerate esetén általában a deploy pipeline futtatja DIRECT_URL-lal.)

4. **Egy query teszt (Node/Next):**  
   A `src/lib/prisma.ts` exportálja a `checkDbConnectivity()` függvényt:  
   `prisma.$queryRaw\`SELECT 1\`` try/catch-kal, ~60 s cache. Pl. health API:
   ```ts
   import { checkDbConnectivity } from '@/lib/prisma'
   const ok = await checkDbConnectivity()
   ```

5. **Ha „fetch failed” / service unreachable:**  
   - `prisma://` / `prisma+postgres://`: a szolgáltatás (Accelerate vagy lokál prisma dev) fut? Van internet/tűzfal?
   - Lokál dev: ha nincs DB, ne állíts be `DATABASE_URL`-t, vagy állíts be érvényes `postgresql://`-t. Így a try/catch + JSON fallback miatt az app nem omlik össze.

### NEXT_PUBLIC_SUPPORT_PHONE (opcionális)
- **Hívj minket:** A header, footer és sticky CTA megjelenített és használt telefonszáma. Pl. `+36301234567`.
- Ha nincs megadva: a kód a `+36301234567` placeholdert használja (cseréld éles számra).

### CALLBACK_WEBHOOK_URL (opcionális)
- **Visszahívás kérés:** Ha megadod, a `/api/callback-request` POST body-t (name, phone, topic, preferredTime, createdAt) továbbítja erre a URL-re (pl. Make.com scenario webhook, Airtable, saját backend).
- Ha nincs: a kérés rögzítve, logolva; webhook nem hívódik.

---

## AI telefon / Voice integráció

### TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN (opcionális)
- **Twilio:** Telefonszám és híváskezelés (voice agent konfigban használandó). A weboldal nem hívja közvetlenül; a Vapi/Retell köti a számot.

### VOICE_AGENT_WEBHOOK_SECRET (voice endpointokhoz)
- **Kötelező** ha használod a `/api/call-summary` vagy `/api/ai-voice` endpointokat. A voice agent (Vapi/Retell) ezt küldi `Authorization: Bearer <secret>` vagy `x-webhook-secret` headerben.
- **call-summary:** webhook hívás hitelesítés.
- **ai-voice:** API kulcs hitelesítés (`Bearer` vagy `x-api-key`).

### OPENAI_API_KEY (ai-voice)
- **AI válaszok:** A `/api/ai-voice` ezzel generál rövid választ (gpt-4o-mini). Ha nincs, fallback szöveg kerül vissza.

### TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (opcionális)
- **Telegram:** Hívás összefoglaló értesítés a `/api/call-summary` után. Bot token + chat ID (ahova küldjük az üzenetet).

### ADMIN_EMAIL
- **Értesítések:** Visszahívás kérés, hívás összefoglaló, **gyanús belépés / fiókzárolás**, **admin anomália**, **új admin eszköz / szokatlan ország**, **és admin jelszó-visszaállítás** e-mail címzettje. Ha nincs, e-mail nem kerül kiküldésre (audit/log marad, a művelet/belépés nem 500-ozik; a reset kérés általános OK-t ad, de levél nem megy ki).
- **Admin anomália (valós idejű, nem blokkol):** nagy CSV-export (alap: ≥100 sor), tömeges árváltoztatás (≥10 termék), burst törlés (≥5 termék/user/kupon törlés 10 perc alatt). Küszöbök: `ADMIN_ANOMALY_CSV_MIN`, `ADMIN_ANOMALY_BULK_PRICE_MIN`, `ADMIN_ANOMALY_DELETE_MIN`, `ADMIN_ANOMALY_DELETE_WINDOW_MIN` (perc). `RESEND_API_KEY` kell a tényleges levélhez.
- **Admin belépés riasztás:** új eszköz (SHA-256 ujjlenyomat UA + Client Hints-ből; a nyers anyag nem megy DB-be, a UI csak prefixet lát) vagy szokatlan ország (CDN geo header: `cf-ipcountry`, `x-vercel-ip-country`, `cloudfront-viewer-country`). Az első belépés a baseline, arra nincs riasztás. Geo header nélkül csak az eszköz-riasztás él. `RESEND_API_KEY` kell a tényleges levélhez.
- **Admin jelszó-visszaállítás:** a reset levél **15 perces linket** tartalmaz, **soha nem a nyers `ADMIN_API_KEY`-t**. A 2. lépés a TOTP. `RESEND_API_KEY` kell a tényleges levélhez.

### CRON_SECRET (napi adatmegőrzési job)
- **Cron:** A `GET /api/cron/data-retention` (Vercel Cron, napi 1×) ezt várja: `Authorization: Bearer <CRON_SECRET>`. Ha nincs vagy nem egyezik, 401.
- Vercelnél állíts be egy titkos értéket (pl. 32 char), és a Cron Jobs automatikusan küldi a headerben.

### Callback rendszer (DB nélkül)
- Ha **DATABASE_URL** nincs: a callback kérés **nem** mentődik DB-be. Legalább egy fallback kötelező: **ADMIN_EMAIL + RESEND_API_KEY** (e-mail) **vagy** **CALLBACK_WEBHOOK_URL**. Ha egyik sincs → 500 + „Callback rendszer nincs konfigurálva”.

---

## Összefoglaló

| Változó                     | Kötelező | Megjegyzés |
|-----------------------------|----------|------------|
| DATABASE_URL                | Nem      | Ha nincs: JSON orders, 503 auth. Ha van de elérhetetlen: ordersCount/orders try/catch → JSON fallback. |
| DIRECT_URL                  | Nem      | Csak ha Prisma Accelerate + migráció. |
| JWT_SECRET                  | Auth-hoz | Regisztráció/login + admin JWT HMAC. Csere → admin sessionök érvénytelenek. |
| ADMIN_API_KEY               | Adminhoz | Admin belépés. Csere → JWT `ak`/`sv` miatt a régi sütik érvénytelenek. |
| ADMIN_KEY_MAX_AGE_DAYS      | Nem      | Admin kulcs max kora napokban (alap 90, 0 = ki). |
| NEXT_PUBLIC_SUPPORT_PHONE   | Nem      | Ügyfélszolgálati telefonszám (Hívj minket). |
| CALLBACK_WEBHOOK_URL        | Nem      | Visszahívás kérések továbbítása (Make/CRM). |
| VOICE_AGENT_WEBHOOK_SECRET  | Voice-hoz| call-summary + ai-voice hitelesítés. |
| OPENAI_API_KEY              | Nem      | ai-voice rövid válaszok (ha nincs: fallback szöveg). |
| TELEGRAM_BOT_TOKEN / CHAT_ID| Nem      | Hívás összefoglaló Telegramra. |
| ADMIN_EMAIL                 | Nem      | Callback + call-summary + lockout + admin anomália-riasztás + új-eszköz/ország riasztás + admin jelszó-reset címzett. |
| CRON_SECRET                 | Cron-hoz | Napi data-retention job (Vercel Cron). |
| RESEND_API_KEY              | E-mailhez| Callback + call-summary + admin anomália-riasztás + admin belépési riasztás (Resend). |

### Aukció / staging (Railway Variables – értékeket ne írd chatbe)

| Változó | Hol | Megjegyzés |
|---------|-----|------------|
| `AUCTION_PUBLIC_ENABLED` | éles / staging | Éles default `false`. Staging: `true` teszthez. |
| `AUCTION_PREVIEW_EMAILS` | éles | Tulajdonosi/teszt aukció UI nyilvános zárva mellett (vesszővel). |
| `AUCTION_STAFF_PREVIEW` | éles | Default `true` – staff előnézet engedélyezése. |
| `AUCTION_SIMULATED_PAYMENTS` | éles | Default `true` – szimulált aukciós fizetés előnézetben (nem valódi Stripe). |
| `CRYPTO_CHECKOUT_PREVIEW` | éles | `true` → kriptó UI; live külön: `CRYPTO_PAYMENTS_LIVE`. |
| `CRYPTO_PAYMENTS_LIVE` | éles | **false** alapértelmezett – valódi CoinGate csak sandbox/OK után. |
| `CRYPTO_DEMO_MODE` | éles | Demo CoinGate rekord token nélkül (nem fizetett rendelés). |
| `STAGING_DATABASE_CONFIRM` | **csak** staging Postgres service | `1` seed futtatás előtt (nincs éles megkerülő flag). |
| `STAGING_AUCTION_SEED` | egyedi shell / one-off | `npm run seed:auction-staging` |
| `AUCTION_EMAIL_TEST_ONLY` | dev / CI | `1` = aukciós tranzakciós levél csak `e2e-*@test.local` címre (élesen ne állítsd). |
| `DEEPL_API_KEY` vagy `OPENAI_API_KEY` | staging / éles | Hirdetés automatikus fordítás (cache DB-ben). |
| `OPENAI_TRANSLATION_MODEL` | opcionális | Fordítás modell (pl. `gpt-4o-mini`). |
| `OPENAI_API_KEY` | éles | **Központi GULUMEN AI** – webshop chat, fordítás, aukció képfelismerés (`gpt-4o-mini` vision). |
| `GULUMEN_AI_VISION_MODEL` | opcionális | Aukció vision modell (alap: `gpt-4o-mini`). |
| `GULUMEN_AI_STORAGE_QUOTA_GB` | opcionális | **Figyelmeztetési küszöb** (70/85/95%) – nem a szolgáltató tényleges DB-kapacitása. |
| `GULUMEN_AI_LEARNING_IMAGE_PREFIX` | opcionális | Bunny mappa tanulási képekhez (alap: `gulumen-ai-learning-images`). |
| `GULUMEN_AI_LEARNING_IMAGE_DIR` | opcionális | Lokális tanulási képtár, ha nincs Bunny feltöltés. |
| `GULUMEN_AI_EMBED_MODEL` | opcionális | Embedding modell (csere esetén chunk újraindexelés / export megjegyzés). |
| `GULUMEN_AI_STORAGE_COST_PER_GB_MONTH_USD` | opcionális | Tárhely költség megjelenítés (csak ha beállítva). |
| `GULUMEN_AI_BACKUP_BUNNY_PREFIX` | opcionális | AI mentés Bunny mappa (alap: `gulumen-ai-backups`). |
| `GULUMEN_AI_BACKUP_DIR` | opcionális | Lokális mentés, ha nincs Bunny. |
| `GULUMEN_AI_OWNED_LEARNING_LIVE` | éles javasolt `true` | Tulajdonosi tanulás: shop katalógus → tudásbázis (`syncCatalogToKnowledge`), oktató dokumentumok – **nem** felhasználói hozzájárulástól függ. Cron: `GET /api/cron/gulumen-ai-learning`. |
| `GULUMEN_AI_TRAINING_COLLECTION_LIVE` | **false** alap | `true` csak jogi jóváhagyás után – felhasználói tanulási adatgyűjtés (hozzájárulás + env). Admin azonnali szünet: `/admin/dashboard/gulumen-ai/consent`. |
| `GULUMEN_AI_LEARNING_LAB` | **false** | `1` = `/ai-tanitas/proba` + `/api/gulumen-ai/learning-lab` (nem `gulumen.com`). |
| `AUCTION_VISION_API_URL` + `AUCTION_VISION_API_KEY` | opcionális | Saját/Gulumen vision fallback OpenAI nélkül – **nem** külön előfizetés szükséges, ha van `OPENAI_API_KEY`. |
| `STRIPE_SECRET_KEY` (`sk_test_…`) | staging | Connect teszt checkout – éles `sk_live_` külön OK. |
| `STRIPE_CONNECT_ACCOUNT_ID` | staging | Opcionális connected account destination. |
| `CRON_SECRET` | staging + éles | `GET /api/cron/close-auctions`, `auction-notifications`. |
| `SHIPPING_FOXPOST_MODE` / `PACKETA` / `GLS` / `MPL` / `DPD` | alap: hiányzik = **disabled** | `sandbox` vagy `live` – valódi feladás csak szerződés után. |
| `SHIPPING_<CARRIER>_API_KEY` | opcionális | Futár API kulcs (szerveroldali). |
