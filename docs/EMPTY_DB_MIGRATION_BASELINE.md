# Üres adatbázis és a Prisma migrációs lánc (MA-8)

Az éles `_prisma_migrations` tábla és a már alkalmazott migrációs fájlok **nem írhatók át**. A `scripts/start.js` továbbra is `prisma migrate deploy`-t futtat a meglévő production adatbázison.

## A hiba

Üres Postgresen a lánc az első fájloknál elhasal:

- `prisma/migrations/20250308120000_add_product_sort_order` – `ALTER TABLE "Product"`
- `prisma/migrations/20250308130000_multilang_descriptions` – szintén `Product`
- A `Product` tábla csak a `20260307120000_add_product_coupon_setting` migrációban jön létre.

Ezért új staging / helyreállított üres adatbázis **nem** építhető fel a jelenlegi lánc változatlan, production-történetet megőrző futtatásával.

## Biztonságos út új adatbázishoz

1. Készíts másolatot / új üres adatbázist. Éles DB-n ne futtass baseline-t.
2. Új adatbázison **ne** a történelmi láncot indítsd első lépésként.
3. Használj külön baseline-t: a jelenlegi `prisma/schema.prisma` szerinti `prisma db push` vagy egy később, tulajdonosi jóváhagyással készített squash dump.
4. Ezután a `_prisma_migrations` táblát a squash / baseline azonosítóra kell állítani (`prisma migrate resolve`), **csak az új adatbázison**.
5. Az éles lánc, a checksumok és a production `migrate deploy` érintetlen marad.

Kézi / adatbázis-lépés marad: új környezet felépítése, baseline dump, `_prisma_migrations` egyeztetés. Ezt a PR nem automatizálja, hogy az éles deploy ne törjön el.

## MA-7 kapcsolódó kézi lépés

A `20260808250000_views_birthday_marketing_backfill` migráció mindenkit feliratkoztatott. A kód a `source=admin` és a meg nem erősített hozzájárulást nem tekinti küldhető marketingnek. A korábbi leiratkozások visszaállítása mentésből vagy naplóból **kézi adatbázis-feladat**, jogásszal egyeztetve. Ez a PR éles adatot nem módosít.
