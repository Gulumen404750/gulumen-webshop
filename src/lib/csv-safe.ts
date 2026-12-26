/** CSV formula injection: Excel/Sheets treat leading =+-@ as formulas. */
export function neutralizeCsvFormula(value: string): string {
  if (!value) return value
  if (/^[=+\-@\t\r]/.test(value)) return `'${value}`
  return value
}
