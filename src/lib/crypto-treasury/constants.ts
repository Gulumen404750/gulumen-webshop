/** Könyvelői nyilatkozat – az export és a UI ezt jeleníti meg. */
export const ACCOUNTANT_FLAG = 'KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES' as const

export const TREASURY_DISCLAIMER =
  'Ez a rendszer nem ad adótanácsot: az ÁFA, az adóalap, a bevallási összeg és a bevétel/árfolyam-nyereség minősítése könyvelői feladat. ' +
  'A számítások tájékoztató jellegűek; a könyvelői mezők szándékosan „' +
  ACCOUNTANT_FLAG +
  '” értéket kapnak.'

export const CRYPTO_ASSETS = ['SOL', 'ETH', 'USDC', 'USDT', 'BTC'] as const

export type CryptoTreasurySettings = {
  csomagolasFtCsomag: string
  filamentFtKg: string
  ingyenesSzallitasHatarFt: string
  riasztasArfolyamIngadozasSzazalek: string
  riasztasNemSweepeltErtekFt: string | null
  riasztasNemSweepeltKorOra: string | null
  riasztasElavultArfolyamOra: string | null
}

export const DEFAULT_CRYPTO_TREASURY_SETTINGS: CryptoTreasurySettings = {
  csomagolasFtCsomag: '350',
  filamentFtKg: '2150',
  ingyenesSzallitasHatarFt: '30000',
  riasztasArfolyamIngadozasSzazalek: '5',
  riasztasNemSweepeltErtekFt: null,
  riasztasNemSweepeltKorOra: null,
  riasztasElavultArfolyamOra: null,
}

export const FORWARD_DONE_STATUS = 'tovabbitva'