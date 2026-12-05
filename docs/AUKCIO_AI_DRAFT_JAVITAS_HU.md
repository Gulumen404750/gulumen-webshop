# Aukció – AI képfelismerés, fotószerkesztő, DB piszkozat (2026-12-05)

## Gyökérok: „A képfelismerés átmenetileg nem elérhető”

1. **Blob / relatív URL:** A vision API csak nyilvános `http(s)` CDN URL-t fogad. Blob előnézet vagy `/media/...` relatív út OpenAI felől nem elérhető → `vision_unavailable`.
   - Javítás: `toVisionAccessibleImageUrls`, kliens csak feltöltött URL-t küld.
2. **Elavult piszkozat:** `localStorage` + globális vision cache miatt régi bútorhirdetés szöveg maradt Higgins dzsekire.
   - Javítás: `AuctionListingDraft` szerveren, képcsere törli a nem `touched` AI-mezőket, fingerprint `contentRevision`-nel.
3. **Éles deploy (Railway):** A `gulumen-webshop` production szolgáltatás deploy log: `NEXTAUTH_SECRET` / `JWT_SECRET` hiányzik, `NEXT_PUBLIC_APP_URL` nincs beállítva → konténer nem indul. **Állítsd vissza a Railway Variables-t** (titok, DB, CDN, OPENAI_API_KEY), majd redeploy.

## Új funkciók

| Terület | Megvalósítás |
|--------|----------------|
| Automatikus AI | Termék lépés belépésekor elemzés + „Újraelemzés AI-val” |
| Piszkozat | `AuctionListingDraft`, autosave, Piszkozataim |
| Fotószerkesztő | Ceruza ikon, forgatás/fényerő/kontraszt/zoom, mentés ugyanarra a slotra |
| Képek megmaradása | Szerver piszkozat + URL-ek, vissza/előre lépés, refresh |
| Új feltöltés | `/auction/create` új piszkozat; folytatás `?draft=` |

## Éles teszt checklist (közzététel után)

1. Új piszkozat → 5 fotó → szerkesztés → Termék lépés (AI) → vissza fotókhoz → refresh → Piszkozataim → közzététel BÉTA.

## Screenshot / videó

Éles oldal jelenleg deploy hiba miatt nem ellenőrizhető ebből a környezetből. Railway javítás + merge után ismételt walkthrough szükséges.