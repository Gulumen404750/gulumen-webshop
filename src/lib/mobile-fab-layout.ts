/** Egyetlen mobil/desktop lebegő gomb: AI chat a jobb alsó sarokban. */
export const MOBILE_FAB_Z = 45

export const mobileFabBottom = 'max(1rem, env(safe-area-inset-bottom, 1rem))'
export const mobileFabRight = 'max(1rem, env(safe-area-inset-right, 1rem))'

/** Aukció alsó tab (3.75rem) + biztonsági rés – hibajelentés FAB. */
export const auctionFeedbackFabBottom =
  'calc(3.75rem + env(safe-area-inset-bottom, 0px) + 0.75rem)'

/** Kör alakú mobil FAB ~52px */
export const mobileFabCircleClass = 'h-[3.25rem] w-[3.25rem] min-h-[3.25rem] min-w-[3.25rem]'

/** Jobb oldali inset + ~1rem biztonsági sáv */
export const mobileAiFabMaxWidth =
  'min(16rem, calc(100vw - max(1rem, env(safe-area-inset-left, 1rem)) - max(1rem, env(safe-area-inset-right, 1rem)) - 1rem))'
