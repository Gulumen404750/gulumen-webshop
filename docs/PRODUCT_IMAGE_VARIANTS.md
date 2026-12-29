# Shop termékkép méretváltozatok

Bunny Optimizer **nincs** bekapcsolva. A `?width=` query nem méretez; a kártyák előre elkészített WebP fájlokat használnak.

## Fájlnevek

Az eredeti megmarad. Mellé kerül:

| Eredeti | Változatok |
|---------|------------|
| `naptarlap-tarto-1.webp` | `naptarlap-tarto-1-w400.webp`, `-w800.webp`, `-w1200.webp` |
| `admin-….webp` | ugyanebben a mappában `-w400` / `-w800` / `-w1200` |

A kártya `srcset` közvetlenül a Bunny pull zone-ról tölt, `/_next/image` nélkül. Ha a változat 404, a megjelenítő az **eredetit** kéri, így a kép nem tűnik el.

## Feltöltés (webshop)

- Admin: `src/app/api/admin/upload/route.ts` → `persistOptimizedWebp` (eredeti max 2000 px WebP + három változat).
- Külső URL ingest: `persistOptimizedWebp`.
- Aukció / béta visszajelzés feltöltés **nem** készít shop kártyaváltozatot.

## Backfill

```bash
npx tsx scripts/backfill-product-image-variants.ts
npx tsx scripts/backfill-product-image-variants.ts --dry-run --limit=20 --after-id=<productId>
```

Alapértelmezés: **dry-run**, nincs Bunny PUT/DELETE, csak HEAD kérés nézi, mi van már meg. Apply csak:

```bash
ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL=1 npx tsx scripts/backfill-product-image-variants.ts --apply --limit=5
```

Az apply az eredetit letölti, a változatokat mellé tölti, az eredetit nem írja felül.

- A fő kép, a galéria és a 360-as kockák (`images360`) is sorra kerülnek.
- Csak a hiányzó változat készül el, és az, amelynek az eredetijét azóta azonos néven lecserélték (`Last-Modified`).
- A `--limit` a munkát igénylő képekre vonatkozik, és termékhatáron áll meg, ezért valamivel több kép is elkészülhet. Folytatás a kiírt `--after-id` értékkel.
- `--after-id` nélkül mindig minden terméket végignéz, így az új termékeket és a régi termékek új képeit is megtalálja.
- Egy hibás kép nem állítja meg a többit. A hibák a futás végén látszanak, a kilépési kód ilyenkor 1.

## Studio feltöltés (későbbi lépés, ez a feladat nem módosítja)

A studio `bunny.py` a kész helyi fájlt a SKU mappába tölti, optimizer és változat nélkül. A shop fallback miatt ezek az eredetik továbbra is megjelennek.

Később a studio ugyanezeket a neveket gyárthatja a feltöltött eredeti mellé, ugyanabban a SKU mappában:

1. Tartsa meg az eredetit (`sku/nev.webp` vagy `.jpg` / `.png`).
2. Sharp/Pillow: max 400 / 800 / 1200 px szélesség, WebP, 800 px cél ≤ 100 kB.
3. Feltöltés: `sku/nev-w400.webp`, `sku/nev-w800.webp`, `sku/nev-w1200.webp`.
4. Ne kapcsolja be a Bunny Optimizert, és ne támaszkodjon `?width=`-re.

Amíg ez nincs meg, a kártya srcset 404 után az eredetit mutatja.
