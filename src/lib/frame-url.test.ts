import { describe, expect, it } from 'vitest'
import { playbackFrameUrl, resolveFrameUrl } from './frame-url'

const FRAMES = [1, 2, 3].map((n) => `https://gulumen.b-cdn.net/360/vaza-${n}.webp`)

describe('360-as kockák címe', () => {
  it('hiányzó változatnál az eredetit jegyzi meg, és lejátszás közben nem kér 404-es fájlt', async () => {
    const requested: string[] = []
    const load = async (url: string) => {
      requested.push(url)
      return !url.includes('-w1200') || url.includes('vaza-2')
    }
    const resolved: Record<string, string> = {}
    for (const frame of FRAMES) resolved[frame] = await resolveFrameUrl(frame, load)
    expect(requested.filter((url) => url.includes('-w1200'))).toHaveLength(3)

    const played = [...FRAMES, ...FRAMES].map((frame) => playbackFrameUrl(frame, resolved))
    expect(played.slice(0, 3)).toEqual([
      FRAMES[0],
      'https://gulumen.b-cdn.net/360/vaza-2-w1200.webp',
      FRAMES[2],
    ])
    expect(played.slice(3)).toEqual(played.slice(0, 3))
  })

  it('időtúllépéskor az ismeretlen kocka az eredetiből megy', () => {
    expect(playbackFrameUrl(FRAMES[0], {})).toBe(FRAMES[0])
  })
})
