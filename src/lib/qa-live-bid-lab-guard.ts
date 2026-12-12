/**
 * Csak elkülönített QA labor DB — soha éles vagy ismeretlen Railway prod Postgres.
 */
export function assertQaLiveBidLabDatabase(): void {
  if (process.env.ALLOW_QA_LIVE_BID_LAB !== '1') {
    throw new Error('Állítsd be ALLOW_QA_LIVE_BID_LAB=1 a labor resethez.')
  }
  const appIsProdHost = (process.env.NEXT_PUBLIC_APP_URL ?? '').includes('gulumen.com')
  if (process.env.NODE_ENV === 'production' && appIsProdHost) {
    throw new Error('QA labor reset tiltott éles APP host mellett.')
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? '').toLowerCase()
  if (appUrl.includes('gulumen.com')) {
    throw new Error('QA labor tiltott éles APP_URL mellett.')
  }

  const dbUrl = (process.env.DATABASE_URL ?? '').toLowerCase()
  if (!dbUrl) {
    throw new Error('DATABASE_URL kötelező a QA laborhoz.')
  }
  if (dbUrl.includes('gulumen.com')) {
    throw new Error('QA labor tiltott éles adatbázis URL-n.')
  }

  const allowed =
    dbUrl.includes('gulumen_qa_lab') ||
    dbUrl.includes('qa_lab') ||
    dbUrl.includes('qa-live-bid')
  const local = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')

  if (!local && !allowed) {
    throw new Error(
      'QA labor DB csak lokális gulumen_qa_lab vagy egyértelműen jelölt qa lab URL lehet (staging: STAGING_DATABASE_CONFIRM + staging host).'
    )
  }

  if (dbUrl.includes('railway.app') && process.env.STAGING_DATABASE_CONFIRM !== '1') {
    throw new Error('Railway QA DB-hez STAGING_DATABASE_CONFIRM=1 kell.')
  }
}