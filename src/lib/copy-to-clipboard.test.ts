import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyTextToClipboard } from './copy-to-clipboard'

describe('copyTextToClipboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns true only when clipboard write succeeds', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await expect(copyTextToClipboard('https://www.gulumen.com/termek/x?color=%23fff')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledOnce()
  })

  it('returns false when clipboard write fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await expect(copyTextToClipboard('https://www.gulumen.com/termek/x')).resolves.toBe(false)
  })

  it('returns false when the clipboard API is missing', async () => {
    vi.stubGlobal('navigator', {})
    await expect(copyTextToClipboard('https://www.gulumen.com/termek/x')).resolves.toBe(false)
  })
})
