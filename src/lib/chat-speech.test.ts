import { describe, expect, it } from 'vitest'
import {
  chatTextToSpeechPlain,
  speechTranscriptLikelyEcho,
  VOICE_GREETING_HU,
} from '@/lib/chat-speech'

describe('chatTextToSpeechPlain', () => {
  it('strips markdown bold and collapses whitespace', () => {
    expect(chatTextToSpeechPlain('**Szia** világ\n\nmásodik')).toBe('Szia világ második')
  })

  it('has fixed Hungarian greeting', () => {
    expect(VOICE_GREETING_HU).toContain('Guluman')
  })
})

describe('speechTranscriptLikelyEcho', () => {
  const line = 'Az ár tízezer forint és készleten van három darab.'

  it('treats TTS echo in the spoken window as echo', () => {
    expect(speechTranscriptLikelyEcho('tízezer forint', line, 10)).toBe(true)
  })

  it('treats novel user phrase as not echo', () => {
    expect(speechTranscriptLikelyEcho('másik termék ára', line, 10)).toBe(false)
  })

  it('treats early TTS prefix as echo when charIndex is still zero', () => {
    const spoken = 'Helló, Guluman vagyok. Miben segíthetek?'
    expect(speechTranscriptLikelyEcho('guluman vagyok', spoken, 0)).toBe(true)
    expect(speechTranscriptLikelyEcho('vízibiciklit keresek', spoken, 0)).toBe(false)
  })
})