import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('product card image loading', () => {
  const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf-8')
  const image = readFileSync(join(process.cwd(), 'src/components/SafeProductImage.tsx'), 'utf-8')
  const spin = readFileSync(join(process.cwd(), 'src/components/ProductFrames360Spin.tsx'), 'utf-8')
  const stagger = readFileSync(join(process.cwd(), 'src/components/ProductStaggerItem.tsx'), 'utf-8')
  const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf-8')
  const shop = readFileSync(join(process.cwd(), 'src/components/ShopContent.tsx'), 'utf-8')

  it('loads cards from Bunny srcset and keeps an original fallback', () => {
    expect(card).toContain('buildProductCardImageSources')
    expect(card).toContain('preferNative')
    expect(card).toContain('fallbackSrc={cardImage.original}')
    expect(card).toContain('placeholder')
    expect(card).not.toContain('optimize')
    expect(image).toContain('srcSet={displaySrcSet}')
    expect(image).toContain('fallbackSrc')
    expect(image).toContain('nativeImageAlreadyBroken')
    expect(image).toContain('recoverIfBroken')
  })

  it('preloads 360 frames before the 80 ms spin starts', () => {
    expect(spin).toMatch(/Promise\.all\(\s*frames\.map/)
    expect(spin).toContain('framesReady')
    expect(spin).toContain('FRAME_MS')
    expect(spin).toMatch(/if \(mode !== 'page' \|\| paused \|\| reduced \|\| !framesReady/)
  })

  it('shortens stagger and skips the first row; shop priorities only the first visible cards', () => {
    expect(stagger).toContain('product-stagger-item--instant')
    expect(css).toContain('0.22s')
    expect(shop).toContain('priority={i < 2}')
  })
})
