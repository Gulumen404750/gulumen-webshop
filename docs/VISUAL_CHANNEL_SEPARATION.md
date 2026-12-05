# Gulumen – vizuális SHOP / AUCTION elkülönítés

Utolsó frissítés: 2026-12-05

## Kötelező felületváltó

Teljes követelmény (desktop, mobil, URL, kosár, teszt szélességek): **`docs/CHANNEL_SWITCHER_REQUIREMENTS.md`**.

- Komponens: `src/components/channel/GulumenChannelSwitcher.tsx`
- **Shop fejléc:** `src/components/Header.tsx` (Gulumen Shop branding)
- **Auction fejléc:** `src/components/auction/AuctionHeader.tsx` (GULUMEN AUCTION, lila accent)
- **Router:** `ChannelHeader` / `ChannelFooter` – URL alapján (`src/lib/sales-channel.ts`)
- **WEBSHOP** → `/shop`
- **AUKCIÓ** → `/auction`
- Kosár és `MobileCartStickyBanner` **csak shop** csatornán (`ShopOnlyCartBanner`)
- Mobil: váltó a logo sor alatt, teljes szélesség, menü nélkül is látható

## Auction UI

- Főoldal szekciók: `AuctionHomePage.tsx` (valós DB, üres állapot)
- Termékkártya: `AuctionListingCard.tsx` (visszaszámláló, licit, eladó)
- Alsó nav (mobil): `AuctionMobileTabBar.tsx`
- Feltöltés: `CreateAuctionWizard.tsx` (5 lépés)
- Keresés: `/auction/search`

## Shop UI

- Meglévő shop megtartva; logo → `/shop`, „Gulumen Shop” felirat

## Közös

- User, auth, admin, i18n, theme

## Elkülönített

- Kosár, checkout, auction order, fee stats