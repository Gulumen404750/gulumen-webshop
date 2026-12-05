# GULUMEN – állandó WEBSHOP / AUKCIÓ felületváltó

Utolsó frissítés: 2026-12-05  
Státusz: **implementálva** (`GulumenChannelSwitcher`, PR #175 ág)

## Cél

A GULUMEN SHOP és GULUMEN AUCTION közötti váltás legyen egyszerű, gyors és **minden oldalon** egyértelműen elérhető.

## 1. Asztali számítógép

- A felső fejlécben, a logó mellett vagy a fejléc központi részén **kétállású** kapcsoló:
  - **WEBSHOP** – bevásárlótáska ikon (`ShoppingBag`)
  - **AUKCIÓ** – kalapács ikon (`Gavel`)
- Az aktív felület vizuálisan kiemelve: shop **sky**, auction **violet** (Gulumen arculat).
- Shop: `Header.tsx` – `lg:` breakpointtól középen a váltó.
- Auction: `AuctionHeader.tsx` – ugyanaz a komponens, `active="auction"`.

## 2. Mobil és tablet

- Logo, nyelv, profil, hamburger sor **alatt** külön fejlécsorban a **teljes szélességű** váltó.
- Két gomb **egyenlő szélességű** (`flex-1`).
- Látható **zárt hamburger mellett** is (nem a menüben).
- Tablet (`md`–`lg`): középre igazított második sor (`Header` / `AuctionHeader`).

## 3. Működés

| Szabály | Megvalósítás |
|--------|----------------|
| WEBSHOP → `/shop` | `shopHomeHref()` + `Link` |
| AUKCIÓ → `/auction` | `auctionHomeHref()` + `Link` |
| Egy kattintás | Natív navigáció, nincs extra modal |
| Nincs újra bejelentkezés | Közös auth cookie/session |
| Nyelv megmarad | `LocaleContext` / meglévő i18n kulcsok |
| Világos/sötét megmarad | theme cookie / localStorage (globális layout) |
| Shop kosár megmarad váltáskor | `CartContext` + localStorage, auction útvonalon rejtve |
| Kosár ikon csak shopon | `ShopOnlyCartBanner`, auction fejlécén nincs kosár |
| Auction értesítések / licitek / nyert tételek | Profil aukció hub (`/profil/aukcio/*`), auction nav |
| Böngésző vissza/előre | Next.js App Router history |
| Aktív felület = URL | `salesChannelFromPathname()` → header `active` prop |

**Ne** duplikáld a váltó logikát: egy komponens, két fejléc.

## 4. Megjelenés

- Lekerekített track (`rounded-2xl`), belső padding, `transition-all`, aktív gomb enyhe `scale` + árnyék.
- Rögzített fejléc: váltó a sticky header része; mobil második sor kompakt (`py-2.5`).
- Külön shop és auction fejléc/nav, **azonos** váltó UX.

## 5. Ellenőrzés

Teszt szélességek: 320, 360, 390, 430, 768, 1024, 1440, 1920 px.

- Világos és sötét mód
- Bejelentkezett / kijelentkezett
- Shop és auction kezdőlap (és reprezentatív aloldal)

Képernyőképek: `scripts/capture-ui-screenshots.mjs` → `/opt/cursor/artifacts/` (CI nélkül, lokális dev).

## Kapcsolódó fájlok

- `src/components/channel/GulumenChannelSwitcher.tsx`
- `src/lib/sales-channel.ts`
- `src/components/channel/ChannelHeader.tsx`
- `src/components/Header.tsx`, `src/components/auction/AuctionHeader.tsx`
- `docs/VISUAL_CHANNEL_SEPARATION.md`
- `.cursor/rules/gulumen-development-policy.mdc`