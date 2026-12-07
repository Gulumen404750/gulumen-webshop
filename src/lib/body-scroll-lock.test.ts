import { afterEach, describe, expect, it } from 'vitest'
import {
  acquireBodyScrollLock,
  getBodyScrollLockCount,
  releaseBodyScrollLock,
  resetBodyScrollLockForTests,
} from '@/lib/body-scroll-lock'

describe('body-scroll-lock', () => {
  afterEach(() => {
    resetBodyScrollLockForTests()
  })

  it('ref-count: unlock only when last holder releases', () => {
    acquireBodyScrollLock()
    acquireBodyScrollLock()
    expect(getBodyScrollLockCount()).toBe(2)

    releaseBodyScrollLock()
    expect(getBodyScrollLockCount()).toBe(1)
    if (typeof document !== 'undefined') {
      expect(document.body.style.overflow).toBe('hidden')
    }

    releaseBodyScrollLock()
    expect(getBodyScrollLockCount()).toBe(0)
    if (typeof document !== 'undefined') {
      expect(document.body.style.overflow).toBe('')
      expect(document.documentElement.style.overflow).toBe('')
    }
  })
})