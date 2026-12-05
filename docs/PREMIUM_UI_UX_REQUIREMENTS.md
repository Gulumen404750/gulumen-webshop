# GULUMEN – prémium UI/UX finomítás és funkcionális befejezés

Utolsó frissítés: 2026-12-05  
Kapcsolódó: `docs/CHANNEL_SWITCHER_REQUIREMENTS.md`, `.cursor/rules/gulumen-development-policy.mdc`

## Állapot

A WEBSHOP / AUKCIÓ felületváltó **elfogadott** alap; a fejlesztés ezen épít, anélkül hogy párhuzamos váltó-komponens készülne.

## 1. Fejléc és navigáció

- Logó minden útvonalon megbízhatóan betölt (`GulumenLogo`, `/img/logo.png`).
- Mobil sticky fejléc **nem takarja** a tartalmat: `--site-header-height` ResizeObserver-rel szinkron.
- Asztali fejléc kevésbé zsúfolt; váltó mindig látható (`lg+` shop/auction).
- Világos és sötét mód mindkét csatornán.
- Keresőmező jól olvasható kontraszttal.
- Kosár **csak** shop csatornán.

## 2. Aukciós főoldal

- **Tiltott** vásárlói szövegek: belső dev/audit mondatok (kosár elkülönítés, hamis aktivitás stb.).
- Hero: „A következő nagy fogás rád vár!” + kereskedelmi alcím; CTA: „Aukciók böngészése”, „Eladok valamit”.
- Lila / sötétkék prémium arculat.

## 3. Termékkatalógus

- Termékfotó loading + hiba fallback.
- Mobil: **2 oszlop** ahol elfér; kompakt kategóriasáv; külön szűrőpanel.
- Kártya: fotó, ár, visszaszámláló, licitszám, eladó, kedvencek.

## 4. Valódi képfeltöltés (kiemelt)

- 1–20 kép; kamera; tömeges feltöltés; borító; átrendezés; törlés.
- Sharp WebP tömörítés; típus/méret ellenőrzés; Bunny / lokális `public/uploads`.
- Feltöltésjelző; piszkozat automatikus mentés (localStorage + opcionális szerver).

## 5. Mobil aukciós alsó nav

Főoldal · Keresés · Eladás · Licitjeim · Profil — eladás kiemelve.

## 6. Értesítési központ

Túllicitálás, megnyert aukció, lejáró figyelt tétel, fizetésre váró, eladói új licit, eladás, szállítás; olvasott / olvasatlan.

## 7. Tesztelés

- Világos/sötét, mobil/desktop.
- Staging/lokál seed: ≥20 aukció (`scripts/seed-auction-demo.ts`, **nem** éles).
- Képernyők: teljes betöltés után (`scripts/capture-ui-screenshots.mjs`).

## Tiltások

Éles deploy, éles DB migráció deploy, valódi fizetés — tulajdonosi jóváhagyás nélkül tilos.