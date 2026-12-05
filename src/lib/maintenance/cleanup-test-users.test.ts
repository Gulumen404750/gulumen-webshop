import { describe, expect, it } from 'vitest'

const TEST_EMAIL_RE = /^e2e-[a-z0-9-]+@test\.local$/i

describe('cleanup-test-users email guard', () => {
  it('matches only e2e prefix on test.local', () => {
    expect(TEST_EMAIL_RE.test('e2e-consent-1@test.local')).toBe(true)
    expect(TEST_EMAIL_RE.test('user@gmail.com')).toBe(false)
    expect(TEST_EMAIL_RE.test('other@test.local')).toBe(false)
    expect(TEST_EMAIL_RE.test('e2e-bad@example.com')).toBe(false)
  })
})