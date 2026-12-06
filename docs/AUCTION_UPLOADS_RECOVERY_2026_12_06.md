# Aukció képek – `/uploads` helyreállítási audit (2026-12-06)

## Mi történt?

Élesen az aukciós feltöltés **lokális fallback**-kel (`public/uploads`) mentette a WebP fájlokat, ha a Bunny Storage env hiányzott vagy nem volt aktív. A Railway konténer diskje **nem perzisztens** – redeploy / restart után a fájlok elvesztek, de az adatbázisban maradt a `/uploads/…` URL.

## Javítás (kód)

- Új aukciós fotók: **`persistentOnly`** – élesben csak Bunny Storage, nincs lokális fallback.
- Megjelenítés + közvetlen `/uploads/…` kérések: élesben **CDN rewrite/map** → `https://{pull-zone}/products/{fájlnév}` (ha az objektum létezik a Bunny-n).
- `GET /api/build-info` → `bunnyStorageConfigured` (boolean, kulcs nélkül).

**Fontos:** A Railway-en be kell állítani: `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_API_KEY` (+ opcionálisan `BUNNY_STORAGE_PATH=products`, CDN host).

## Éles audit – 2026-12-06 ~16:31 (Europe/Budapest)

Forrás: `GET https://www.gulumen.com/api/auction/listings` + HTTP HEAD (app `/uploads/…` és `gulumen.b-cdn.net/products/…`).

| Hirdetés ID | Cím | Kép útvonal | App `/uploads` | Bunny `products/` | Teendő |
|-------------|-----|-------------|----------------|-------------------|--------|
| `cmxbj711w001xp74ejl4buel0` | Lakás | `/uploads/auction-cmrm20hg-1796542693088-o5znc3m3.webp` | **404** | **404** | **Újra feltöltés** (fájl nem állítható vissza) |
| `cmxbj73yt002ap74eivjxl9zk` | Lakás | ugyanaz (megosztott borító) | **404** | **404** | **Újra feltöltés** |
| `cmxbnpkls000js24e2yo0xag9` | táska | `/uploads/auction-cmrm20hg-1796549662348-cgyz2bsz.webp` | **404** | **404** | **Újra feltöltés** |

### Összefoglaló

| Kategória | Darab |
|-----------|-------|
| CDN-ről **visszaállítható** (bunny 200) | **0** |
| **Újra feltöltendő** (mindkét hely 404) | **2 egyedi fájl**, **3 hirdetés** érintett |

A két Lakás hirdetés **ugyanazt** a borítóképet használja; egy közös új feltöltés borítót frissíteni lehet szerkesztésből (hirdetés nem törlendő).

## Hogyan futtasd újra az auditot?

```bash
npx tsx scripts/audit-auction-image-urls.ts --base=https://www.gulumen.com
```

Új feltöltés után a válasz `url` mezője `https://…b-cdn.net/products/auction-….webp` formátumú lesz, és redeploy után is megmarad.