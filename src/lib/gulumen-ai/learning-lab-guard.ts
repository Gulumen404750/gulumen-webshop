/** Elkülönített próbaoldal / API – soha éles gulumen.com-on. */
export function isGulumenAiLearningLabEnabled(): boolean {
  if (process.env.GULUMEN_AI_LEARNING_LAB !== '1') return false
  const url = (process.env.NEXT_PUBLIC_APP_URL ?? '').toLowerCase()
  if (url.includes('gulumen.com') && !url.includes('staging')) return false
  return true
}