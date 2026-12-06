import { describe, expect, it } from 'vitest'
import { chatTextToSpeechPlain, VOICE_GREETING_HU } from '@/lib/chat-speech'

describe('chatTextToSpeechPlain', () => {
  it('strips markdown bold and collapses whitespace', () => {
    expect(chatTextToSpeechPlain('**Szia** világ\n\nmásodik')).toBe('Szia világ második')
  })

  it('has fixed Hungarian greeting', () => {
    expect(VOICE_GREETING_HU).toContain('Guluman')
  })
})