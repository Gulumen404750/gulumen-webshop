# Aukciós hirdetés fordítások – pótlási terv (régi aktív hirdetések)

## Cél

A közzététel óta tárolt eredeti `title` / `description` változatlan. A látogatói nyelvhez tartozó fordítások az `AuctionListingTranslation` táblában vannak; a `sourceLocale` és `translationFingerprint` mezők a listing soron.

Régi aktív hirdetéseknél a fordítások hiányozhatnak (a korábbi közzététel szinkron fordítást várhatott, vagy nem futott le).

## Ellenőrzés (nem költséges)

```bash
npx tsx scripts/backfill-auction-listing-translations.ts --dry-run
```

Kimenet: `listingId`, cím, `sourceLocale`, hiányzó célnyelvek.

## Pótlás – csak jóváhagyással

**Tömeges fordítás API-hívásokkal jár** (DeepL / OpenAI). Alapból **nem fut**.

Futtatás csak explicit env mellett, limitált kötegben:

```bash
ALLOW_AUCTION_TRANSLATION_BACKFILL=1 npx tsx scripts/backfill-auction-listing-translations.ts --limit 10
```

- `--dry-run`: csak lista (alapértelmezett)
- `--limit N`: legfeljebb N hirdetés fordítása egy futásban
- Env nélkül a script kilép hibával

## Üzemeltetői javaslat

1. Futtasd `--dry-run`-t éles DB-vel; becsüld a hiányzó locale × sor számot × átlag token.
2. Döntés után kis batch (`--limit 5`) teszt egy staging DB-n.
3. Éles pótlás éjszakai ablakban, batch-enként, költségfigyeléssel (Gulumen AI / DeepL dashboard).

Új közzétéésektől kezdve a fordítás **háttérben** indul (`scheduleAuctionListingTranslations`), a hirdetőt nem várja meg.