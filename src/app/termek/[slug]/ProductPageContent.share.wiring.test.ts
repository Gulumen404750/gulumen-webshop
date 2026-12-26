import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('ProductPageContent share wiring', () => {
  const src = readFileSync(
    join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'),
    'utf-8'
  )

  it('shows the success toast only after a successful clipboard copy', () => {
    expect(src).toContain('copyTextToClipboard')
    expect(src).toContain("copied ? t('product.shareCopied') : t('product.shareCopyFailed')")
    expect(src).not.toMatch(/catch\s*\{\s*toast\(t\('product\.shareCopied'\)\)/)
  })

  it('still copies the product URL with the selected color', () => {
    expect(src).toContain('buildColorableProductShareUrl')
    expect(src).toContain('colorHex: selectedColor.hex')
  })
})
