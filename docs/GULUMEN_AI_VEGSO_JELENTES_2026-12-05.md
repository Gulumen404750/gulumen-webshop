# GULUMEN AI – végső rendszerellenőrzés és tanulás aktiválás (2026-12-05)

## Összefoglaló

A **tulajdonosi tanulás** élesen **aktív** (`GULUMEN_AI_OWNED_LEARNING_LIVE=true` a Railway productionön). A **felhasználói tanulási adatgyűjtés** szándékosan **inaktív** maradt, mert a hozzájárulási szabályzat ügyvédi állapota továbbra is `draft_pending_lawyer_review`. A normál AI (chat, vision) változatlanul működik.

## 1. Ellenőrzött funkciók

| # | Követelmény | Eredmény |
|---|-------------|----------|
| 1 | Railway deployment | **SUCCESS** – `main` commit `ebea73b` (és előző `ead9e71` modal javítás) |
| 2 | Hozzájárulási modal desktop + mobil | **PASS** – Elfogadom / Nem fogadom el / Bővebben, logó, z-index (éles walkthrough) |
| 3 | Elutasítás tartóssága | **PASS** – új munkamenetbeli belépés után nem jelenik meg újra; profilon „Elutasítva” |
| 4 | 404 / 429 javítások | **Részben éles** – `ebea73b` után: nincs nyam-cat GIF kérés, Frankfurter `.app`; heartbeat kliens throttle csökkenti a `too_frequent` zajt |
| 5 | Teljes tudásbázis + képek export | **Kód + unit teszt** – `export-sovereign.ts` JSONL + képrészek; éles admin API **nem** futtatva (admin jog nélkül) |
| 6 | Napi mentés + restore teszt | **Unit teszt** – `backup-orchestrator.test.ts` (SHA + gunzip JSON); éles `GulumenAiBackupRun` cron admin nélkül nem ellenőrizve |
| 7 | JSONL export | **Implementálva** a teljes export jobban (`training-jsonl` rész) |
| 8 | Szuverén költözés | **Gyors + teljes export** offline formátum, embedding megjegyzés, asszisztens prompt rev |
| 9 | Visszavonás utáni adatkezelés | **Kód** – `stopConsentBasedTrainingForUser` archivál + képtár törlés |
| 10 | Tesztfiók törlés | **API kész** – `POST /api/admin/maintenance/cleanup-test-users` (`dryRun: true` először); éles törlés admin bejelentkezést igényel |
| 11 | DB biztonsági figyelmeztetések | **Javítva** – `storage-metrics` whitelist + `Prisma.raw` (Semgrep `$queryRawUnsafe` helyett) |
| 12 | Központi asszisztens | **Policy + kód** – `/api/chat` és auction vision ugyanaz az `assistant.ts` / handbook / RAG |

## 2. Tanulás aktiválás állapota

| Kapcsoló | Érték (production) | Hatás |
|----------|-------------------|--------|
| `GULUMEN_AI_OWNED_LEARNING_LIVE` | **true** | Katalógus szinkron, oktató dokumentumok, jóváhagyott platform tudás |
| `GULUMEN_AI_TRAINING_COLLECTION_LIVE` | **nincs / false** | Felhasználói fotó/javítás archiválás **ki** |
| Admin pause (`Setting`) | false | Felhasználói gyűjtés további féke nem aktív |

**Jogi jóváhagyás után egy lépés:** Railway Variables → `GULUMEN_AI_TRAINING_COLLECTION_LIVE=true` → redeploy. Opcionális azonnali leállítás: Admin → AI hozzájárulás → „Felhasználói gyűjtés leállítása”.

## 3. Folyamatos tanulás (architektúra)

- **Tulajdonosi források:** shop termékek (`catalog_sync`), admin dokumentumok / owner-chat, jóváhagyott bejegyzések – **automatikusan** indexelhetők owned flag mellett.
- **Felhasználói források:** vision javítások, tanulási képek – csak `granted` + user collection flag + nem paused → **`pending_review`**, közös tudásbázisba csak admin jóváhagyás után.
- **Cron (CRON_SECRET):** `GET /api/cron/gulumen-ai-learning` (napi katalógus), `GET /api/cron/gulumen-ai-backup` (mentés).

## 4. Admin felügyelet

`/admin/dashboard/gulumen-ai/consent` – tulajdonosi / felhasználói gyűjtés státusz, hozzájárulási statisztikák, tudásnövekedés 7/30 nap, jóváhagyott/pending szám, képtár, utolsó sikeres mentés, napló.

## 5. Fennmaradó / teendők

1. Adminnal: `cleanup-test-users` (`dryRun` majd törlés) – éles `e2e-*@test.local` fiókok.
2. Railway cron ütemezés: `gulumen-ai-learning` + `gulumen-ai-backup` (ha még nincs).
3. Ügyvédi OK után: `GULUMEN_AI_TRAINING_COLLECTION_LIVE=true`.
4. Éles teljes export + mentés napló egyszeri admin smoke.

## 6. CI

`npm run test:ci` – **987 teszt**, 214 fájl, zöld (`ebea73b`).